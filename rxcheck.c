#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <sys/utsname.h>
#include <unistd.h>

typedef struct { int timeout, sig, code, output_truncated; long ms; char output[2048]; } Run;
static long tick(void){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return (long)t.tv_sec*1000+t.tv_nsec/1000000;}
static void usage(const char*p){fprintf(stderr,"Usage: %s --binary PATH --input FILE [--report report.json] [--runs 5] [--timeout-ms 3000] [--signal SIGSEGV]\n",p);}
static int hash_file(const char *path,char out[65]){int q[2];if(pipe(q))return -1;pid_t c=fork();if(c<0)return -1;if(!c){dup2(q[1],1);close(q[0]);close(q[1]);execlp("sha256sum","sha256sum",path,(char*)0);_exit(127);}close(q[1]);char b[256]={0};ssize_t n=read(q[0],b,255);close(q[0]);int st;waitpid(c,&st,0);if(n<64||!WIFEXITED(st)||WEXITSTATUS(st))return -1;memcpy(out,b,64);out[64]=0;return 0;}
static Run execute(const char *bin,const char *input,long limit){
 Run r={0};r.code=-1;int in=open(input,O_RDONLY),outfd;char tmp[]="/tmp/rxcheck-output-XXXXXX";
 if(in<0){r.code=126;return r;}outfd=mkstemp(tmp);if(outfd<0){close(in);r.code=126;return r;}unlink(tmp);
 long start=tick();pid_t p=fork();if(p<0){close(in);close(outfd);r.code=126;return r;}
 if(!p){dup2(in,0);dup2(outfd,1);dup2(outfd,2);close(in);close(outfd);execl(bin,bin,(char*)0);_exit(127);}
 close(in);int st=0;
 for(;;){pid_t w=waitpid(p,&st,WNOHANG);if(w==p)break;if(w<0&&errno!=EINTR){r.code=126;break;}if(tick()-start>=limit){kill(p,SIGKILL);waitpid(p,&st,0);r.timeout=1;break;}struct timespec z={0,10000000};nanosleep(&z,0);}
 r.ms=tick()-start;if(!r.timeout){if(WIFSIGNALED(st))r.sig=WTERMSIG(st);else if(WIFEXITED(st))r.code=WEXITSTATUS(st);}
 if(lseek(outfd,0,SEEK_SET)>=0){ssize_t n=read(outfd,r.output,sizeof(r.output)-1);if(n>=0){r.output[n]=0;if(n==(ssize_t)sizeof(r.output)-1)r.output_truncated=1;}}
 close(outfd);return r;
}
static const char *sigtext(int s){const char*p=strsignal(s);return p?p:"UNKNOWN";}
static int signal_matches(const char *expected,int s){
 if(!expected)return 0;
 if(!strcasecmp(expected,sigtext(s)))return 1;
 if(!strcasecmp(expected,"SIGSEGV")&&s==SIGSEGV)return 1;
 if(!strcasecmp(expected,"SIGABRT")&&s==SIGABRT)return 1;
 if(!strcasecmp(expected,"SIGBUS")&&s==SIGBUS)return 1;
 if(!strcasecmp(expected,"SIGILL")&&s==SIGILL)return 1;
 if(!strcasecmp(expected,"SIGFPE")&&s==SIGFPE)return 1;
 if(!strcasecmp(expected,"SIGTERM")&&s==SIGTERM)return 1;
 if(!strcasecmp(expected,"SIGKILL")&&s==SIGKILL)return 1;
 return atoi(expected)==s;
}
static void js(FILE*f,const char*s){fputc('"',f);for(;*s;s++){unsigned char c=*s;if(c=='"'||c=='\\'){fputc('\\',f);fputc(c,f);}else if(c<32)fprintf(f,"\\u%04x",c);else fputc(c,f);}fputc('"',f);}
static void jr(FILE*f,Run r){fprintf(f,"{\"timed_out\":%s,\"signal\":%d,\"signal_name\":",r.timeout?"true":"false",r.sig);js(f,r.sig?sigtext(r.sig):"NONE");fprintf(f,",\"exit_code\":%d,\"elapsed_ms\":%ld,\"output\":",r.code,r.ms);js(f,r.output);fprintf(f,",\"output_truncated\":%s}",r.output_truncated?"true":"false");}
static int not_testable_report(const char *path,const char *reason){
 int fd=open(path,O_WRONLY|O_CREAT|O_EXCL,0600);
 if(fd<0){perror(path);return 2;}
 FILE *f=fdopen(fd,"w");
 if(!f){close(fd);return 2;}
 fprintf(f,"{\n\"schema\":\"replixor.report.v1\",\n\"verdict\":\"NOT_TESTABLE\",\n\"reason_code\":");
 js(f,reason);
 fputs(",\n\"runs\":[],\n\"limitations\":[\"Claim validation failed before execution; no program was run.\"]\n}\n",f);
 fclose(f);
 fprintf(stderr,"NOT_TESTABLE (%s)\nReport: %s\n",reason,path);
 return 3;
}
int main(int argc,char**argv){const char*bin=0,*input=0,*out="report.json",*expected=0,*claim=0;int count=5;long limit=3000;char cbh[65]={0},cih[65]={0},bval[1024]={0},ival[1024]={0},eval[128]={0},site[128]={0},build_id[256]={0},os_name[128]={0},command[512]={0},permission[64]={0};int bad_bhash=0,bad_ihash=0;
for(int i=1;i<argc;i++){if(!strcmp(argv[i],"--claim")&&i+1<argc)claim=argv[++i];else if(!strcmp(argv[i],"--binary")&&i+1<argc)bin=argv[++i];else if(!strcmp(argv[i],"--input")&&i+1<argc)input=argv[++i];else if(!strcmp(argv[i],"--report")&&i+1<argc)out=argv[++i];else if(!strcmp(argv[i],"--runs")&&i+1<argc)count=atoi(argv[++i]);else if(!strcmp(argv[i],"--timeout-ms")&&i+1<argc)limit=atol(argv[++i]);else if(!strcmp(argv[i],"--signal")&&i+1<argc)expected=argv[++i];else{usage(argv[0]);return 2;}}
if(claim){FILE*cf=fopen(claim,"r");if(!cf){perror(claim);return 2;}char line[2048];while(fgets(line,sizeof line,cf)){char*nl=strpbrk(line,"\r\n");if(nl)*nl=0;char*eq=strchr(line,'=');if(!eq)continue;*eq++=0;if(!strcmp(line,"binary"))snprintf(bval,sizeof bval,"%s",eq);else if(!strcmp(line,"input"))snprintf(ival,sizeof ival,"%s",eq);else if(!strcmp(line,"signal"))snprintf(eval,sizeof eval,"%s",eq);else if(!strcmp(line,"binary_sha256")){if(strlen(eq)!=64)bad_bhash=1;else memcpy(cbh,eq,65);}else if(!strcmp(line,"input_sha256")){if(strlen(eq)!=64)bad_ihash=1;else memcpy(cih,eq,65);}else if(!strcmp(line,"site_offset"))snprintf(site,sizeof site,"%s",eq);else if(!strcmp(line,"build"))snprintf(build_id,sizeof build_id,"%s",eq);else if(!strcmp(line,"os"))snprintf(os_name,sizeof os_name,"%s",eq);else if(!strcmp(line,"command"))snprintf(command,sizeof command,"%s",eq);else if(!strcmp(line,"permission"))snprintf(permission,sizeof permission,"%s",eq);else if(!strcmp(line,"runs"))count=atoi(eq);else if(!strcmp(line,"timeout_ms"))limit=atol(eq);}fclose(cf);if(!bval[0]||!ival[0]||!eval[0]||!build_id[0]||!os_name[0]||!command[0]||strcmp(permission,"authorized")||bad_bhash||bad_ihash||!cbh[0]||!cih[0])return not_testable_report(out,"CLAIM_FIELDS_MISSING_OR_HASH_MALFORMED");bin=bval;input=ival;expected=eval;}
if(!bin||!input||count<1||count>50||limit<100||limit>600000||access(bin,X_OK)||access(input,R_OK)){usage(argv[0]);return 2;}
char bh[65],ih[65];if(hash_file(bin,bh)||hash_file(input,ih)){fprintf(stderr,"sha256sum unavailable or hash failed\n");return 2;}
if(claim&&(!cbh[0]||!cih[0]||bad_bhash||bad_ihash||strlen(cbh)!=64||strlen(cih)!=64))return not_testable_report(out,"CLAIM_HASH_MISSING_OR_MALFORMED");if((cbh[0]&&strcmp(cbh,bh))||(cih[0]&&strcmp(cih,ih)))return not_testable_report(out,"CLAIM_HASH_MISMATCH");
Run*r=calloc((size_t)count,sizeof(*r));if(!r)return 2;int stable=1,firstsig=0,observed=0;for(int i=0;i<count;i++){r[i]=execute(bin,input,limit);if(i==0)firstsig=r[i].sig;else if(r[i].sig!=firstsig||r[i].code!=r[0].code||r[i].timeout!=r[0].timeout)stable=0;if(r[i].timeout)stable=0;if(r[i].sig)observed=r[i].sig;}
char ctl[]="/tmp/rxcheck-control-XXXXXX";int fd=mkstemp(ctl);Run empty=execute(bin,"/dev/null",limit),zero={0,0,126,0};if(fd>=0){close(fd);fd=open(ctl,O_WRONLY|O_TRUNC);if(fd>=0){unsigned char v=0;write(fd,&v,1);close(fd);}zero=execute(bin,ctl,limit);unlink(ctl);}int control=(observed&&((empty.sig==observed)||(zero.sig==observed)));
const char*verdict="INCONCLUSIVE",*reason="CLAIM_NOT_ESTABLISHED";if(!expected){verdict="NOT_TESTABLE";reason="EXPECTED_SIGNAL_NOT_DECLARED";}else if(!observed){reason="EXPECTED_CRASH_NOT_OBSERVED";}else if(!signal_matches(expected,observed)){reason="OBSERVED_SIGNAL_DIFFERS_FROM_CLAIM";}else if(!stable){reason="REPEATED_RUNS_NOT_CONSISTENT";}else if(control){reason="CRASH_ALSO_OBSERVED_WITH_CONTROL_INPUT";}else if(site[0]){reason="CLAIMED_LOCATION_NOT_VERIFIED_CORE_DUMP_UNAVAILABLE";}else{verdict="VERIFIED";reason="DECLARED_RUNS_MATCHED_CONTROLS_DID_NOT_REPRODUCE";}
int outfd=open(out,O_WRONLY|O_CREAT|O_EXCL,0600);if(outfd<0){perror(out);fprintf(stderr,"Refusing to overwrite an existing report. Choose a new --report path.\\n");free(r);return 2;}FILE*f=fdopen(outfd,"w");if(!f){close(outfd);free(r);return 2;}fprintf(f,"{\n\"schema\":\"replixor.report.v1\",\n\"binary\":");js(f,bin);fprintf(f,",\n\"binary_sha256\":\"%s\",\n\"input\":",bh);js(f,input);fprintf(f,",\n\"input_sha256\":\"%s\",\n\"expected_signal\":",ih);if(expected)js(f,expected);else fputs("null",f);fprintf(f,",\n\"verdict\":\"%s\",\n\"reason_code\":\"%s\",\n\"runs\":[",verdict,reason);for(int i=0;i<count;i++){if(i)fputc(',',f);jr(f,r[i]);}fputs("],\n\"claim_manifest\":{\"build\":",f);js(f,build_id);fputs(",\"reported_os\":",f);js(f,os_name);fputs(",\"command\":",f);js(f,command);fputs(",\"permission\":",f);js(f,permission);fputs("},\n\"environment\":{\"os\":",f);struct utsname un;if(uname(&un)==0){js(f,un.sysname);fputs(",\"release\":",f);js(f,un.release);fputs(",\"architecture\":",f);js(f,un.machine);}else{js(f,"unknown");fputs(",\"release\":\"unknown\",\"architecture\":\"unknown\"",f);}fputs("},\n\"controls\":{\"empty_input\":",f);jr(f,empty);fputs(",\"zero_byte_input\":",f);jr(f,zero);fprintf(f,"},\n\"limitations\":[\"No secure sandbox; approved programs only.\",\"Core-dump and crash-location parsing not implemented.\",\"Matching signal does not prove root cause.\",\"VERIFIED is limited to declared binary, input and conditions.\",\"Arguments and environment variables are unsupported.\"],\n\"generated_by\":\"rxcheck\"\n}\n");fclose(f);printf("%s (%s)\nReport: %s\n",verdict,reason,out);free(r);return 0;}
