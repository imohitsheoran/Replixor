#define _POSIX_C_SOURCE 200809L
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static uint16_t u16(const unsigned char*p){return (uint16_t)p[0]|(uint16_t)p[1]<<8;}
static uint32_t u32(const unsigned char*p){return (uint32_t)p[0]|(uint32_t)p[1]<<8|(uint32_t)p[2]<<16|(uint32_t)p[3]<<24;}
static uint64_t u64(const unsigned char*p){return (uint64_t)u32(p)|(uint64_t)u32(p+4)<<32;}
static int range(size_t n,uint64_t o,uint64_t z){return o<=n&&z<=n-o;}
static void fail(const char*reason){printf("{\"schema\":\"replixor.core-inspection.v1\",\"status\":\"NOT_TESTABLE\",\"reason_code\":\"%s\"}\n",reason);}
int main(int argc,char**argv){
 if(argc!=2){fprintf(stderr,"Usage: %s CORE_FILE\n",argv[0]);return 2;}
 FILE*f=fopen(argv[1],"rb");if(!f){perror(argv[1]);return 2;}
 if(fseek(f,0,SEEK_END)){fclose(f);return 2;}long ln=ftell(f);if(ln<64||ln>268435456L){fclose(f);fail("CORE_SIZE_INVALID");return 1;}rewind(f);
 size_t n=(size_t)ln;unsigned char*b=malloc(n);if(!b){fclose(f);return 2;}if(fread(b,1,n,f)!=n){free(b);fclose(f);fail("CORE_READ_FAILED");return 1;}fclose(f);
 if(memcmp(b,"\x7f""ELF",4)||b[4]!=2||b[5]!=1||u16(b+16)!=4||u16(b+18)!=62){free(b);fail("NOT_LINUX_X86_64_ELF_CORE");return 1;}
 uint64_t po=u64(b+32);uint16_t pe=u16(b+54),pn=u16(b+56);if(pe<56||!range(n,po,(uint64_t)pe*pn)){free(b);fail("PROGRAM_HEADER_TABLE_INVALID");return 1;}
 int found=0,sig=0;uint32_t pid=0;uint64_t rip=0;
 for(unsigned i=0;i<pn;i++){const unsigned char*p=b+(size_t)po+(size_t)i*pe;if(u32(p)!=4)continue;uint64_t off=u64(p+8),sz=u64(p+32);if(!range(n,off,sz)){free(b);fail("NOTE_SEGMENT_OUT_OF_BOUNDS");return 1;}uint64_t at=off,end=off+sz;
  while(at+12<=end){uint32_t namesz=u32(b+at),descsz=u32(b+at+4),type=u32(b+at+8);at+=12;uint64_t na=((uint64_t)namesz+3)&~3ULL,da=((uint64_t)descsz+3)&~3ULL;if(na>end-at||da>end-at-na){free(b);fail("NOTE_RECORD_OUT_OF_BOUNDS");return 1;}const unsigned char*name=b+at;const unsigned char*d=b+at+na;
   if(type==1&&namesz>=4&&!memcmp(name,"CORE",4)){if(descsz<248){free(b);fail("PRSTATUS_TOO_SHORT");return 1;}sig=u16(d+12);pid=u32(d+32);rip=u64(d+240);found=1;break;}at+=na+da;
  }if(found)break;
 }
 free(b);if(!found){fail("NT_PRSTATUS_NOT_FOUND");return 1;}
 printf("{\"schema\":\"replixor.core-inspection.v1\",\"status\":\"PARSED\",\"architecture\":\"x86_64\",\"signal\":%d,\"pid\":%u,\"instruction_pointer\":\"0x%llx\",\"evidence_scope\":\"ELF NT_PRSTATUS register snapshot; not a root-cause conclusion\"}\n",sig,pid,(unsigned long long)rip);
 return 0;
}
