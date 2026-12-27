#include <stdio.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
typedef struct { const unsigned char *p; size_t n; } V;
static int has(V v,size_t o,size_t n){return o<=v.n && n<=v.n-o;}
static unsigned u16(const unsigned char*p,int le){return le?(unsigned)(p[0]|p[1]<<8):(unsigned)(p[0]<<8|p[1]);}
static uint32_t u32(const unsigned char*p,int le){return le?(uint32_t)p[0]|(uint32_t)p[1]<<8|(uint32_t)p[2]<<16|(uint32_t)p[3]<<24:(uint32_t)p[0]<<24|(uint32_t)p[1]<<16|(uint32_t)p[2]<<8|p[3];}
static void out(const char*f,const char*k,const char*a,const char*b,const char*e,const char*s,const char*r){printf("{\"format\":\"%s\",\"kind\":\"%s\",\"architecture\":\"%s\",\"bitness\":\"%s\",\"endianness\":\"%s\",\"status\":\"%s\",\"reason\":\"%s\"}\n",f,k,a,b,e,s,r);}
static const char *em(unsigned m){switch(m){case 3:return "x86";case 62:return "x86_64";case 40:return "ARM";case 183:return "AArch64";case 243:return "RISC-V";case 20:return "PowerPC";case 21:return "PowerPC64";default:return "unknown";}}
static const char *pm(unsigned m){switch(m){case 0x14c:return "x86";case 0x8664:return "x86_64";case 0x1c0:case 0x1c4:return "ARM";case 0xaa64:return "ARM64";default:return "unknown";}}
static int check(V v){
 if(!v.p||v.n<4){out("unknown","unknown","unknown","unknown","unknown","rejected","file_too_small");return 2;}
 if(v.p[0]==0x7f&&!memcmp(v.p+1,"ELF",3)){
  if(!has(v,0,16)||(v.p[4]!=1&&v.p[4]!=2)||(v.p[5]!=1&&v.p[5]!=2)||v.p[6]!=1){out("ELF","unknown","unknown","unknown","unknown","rejected","invalid_ident");return 2;}
  int b=v.p[4]==2,le=v.p[5]==1;size_t h=b?64:52;
  if(!has(v,0,h)){out("ELF","unknown","unknown",b?"64":"32",le?"little":"big","rejected","truncated_header");return 2;}
  unsigned t=u16(v.p+16,le),m=u16(v.p+18,le),eh=u16(v.p+(b?52:40),le);
  if(eh<h||eh>v.n){out("ELF","unknown","unknown",b?"64":"32",le?"little":"big","rejected","invalid_ehsize");return 2;}
  out("ELF",t==4?"core_dump":t==3?"shared_object":t==2?"executable":t==1?"relocatable":"other",em(m),b?"64":"32",le?"little":"big","valid_header","header_only");return 0;
 }
 if(v.p[0]=='M'&&v.p[1]=='Z'){
  if(!has(v,0,64)){out("PE","unknown","unknown","unknown","little","rejected","truncated_dos_header");return 2;}
  uint32_t o=u32(v.p+60,1);if(!has(v,o,24)||memcmp(v.p+o,"PE\0\0",4)){out("PE","unknown","unknown","unknown","little","rejected","invalid_pe_signature_or_offset");return 2;}
  unsigned m=u16(v.p+o+4,1),z=u16(v.p+o+20,1);const char*b="unknown";
  if(z){if(!has(v,(size_t)o+24,z)){out("PE","unknown",pm(m),"unknown","little","rejected","truncated_optional_header");return 2;}unsigned q=u16(v.p+o+24,1);b=q==0x10b?"32":q==0x20b?"64":"unknown";if(!strcmp(b,"unknown")){out("PE","unknown",pm(m),b,"little","rejected","unsupported_optional_header");return 2;}}
  out("PE",z?"executable_or_dll":"COFF_object",pm(m),b,"little","valid_header","header_only");return 0;
 }
 if(!memcmp(v.p,"MDMP",4)){
  if(!has(v,0,32)){out("Windows_Minidump","crash_dump","unknown","unknown","little","rejected","truncated_minidump_header");return 2;}
  uint32_t count=u32(v.p+8,1),rva=u32(v.p+12,1);
  if(!count || count>65536 || !has(v,(size_t)rva,(size_t)count*12)){out("Windows_Minidump","crash_dump","unknown","unknown","little","rejected","invalid_stream_directory_bounds");return 2;}
  for(uint32_t i=0;i<count;i++){size_t q=(size_t)rva+(size_t)i*12;uint32_t n=u32(v.p+q+4,1),o=u32(v.p+q+8,1);if(!has(v,o,n)){out("Windows_Minidump","crash_dump","unknown","unknown","little","rejected","stream_out_of_bounds");return 2;}}
  out("Windows_Minidump","crash_dump","unknown","unknown","little","valid_header","stream_directory_bounds_valid");return 0;
 }
 if(!memcmp(v.p,"\0asm",4)){if(!has(v,0,8)||u32(v.p+4,1)!=1){out("WASM","module","wasm","32","little","rejected","unsupported_version_or_truncated_header");return 2;}out("WASM","module","wasm","32","little","valid_header","header_only");return 0;}
 uint32_t x=u32(v.p,0);
 if(x==0xfeedface||x==0xfeedfacf||x==0xcefaedfe||x==0xcffaedfe){int le=x==0xcefaedfe||x==0xcffaedfe,b=x==0xfeedfacf||x==0xcffaedfe;size_t h=b?32:28;if(!has(v,0,h)){out("Mach-O","thin","unknown",b?"64":"32",le?"little":"big","rejected","truncated_header");return 2;}uint32_t c=u32(v.p+4,le);out("Mach-O","thin",c==7?"x86":c==0x01000007?"x86_64":c==12?"ARM":c==0x0100000c?"ARM64":"unknown",b?"64":"32",le?"little":"big","valid_header","header_only");return 0;}
 if(x==0xcafebabe||x==0xbebafeca||x==0xcafebabf||x==0xbfbafeca){int le=x==0xbebafeca||x==0xbfbafeca,b=x==0xcafebabf||x==0xbfbafeca;if(!has(v,0,8)){out("Mach-O_FAT","universal","multiple","multiple",le?"little":"big","rejected","truncated_fat_header");return 2;}uint32_t n=u32(v.p+4,le);size_t es=b?32:20;if(!n||n>4096||(size_t)n>(v.n-8)/es){out("Mach-O_FAT","universal","multiple","multiple",le?"little":"big","rejected","invalid_arch_table");return 2;}out("Mach-O_FAT","universal","multiple","multiple",le?"little":"big","valid_header","arch_table_bounds_valid");return 0;}
 /* Standalone COFF object: IMAGE_FILE_HEADER followed by section headers. */
 if(v.n>=20){
  unsigned m=u16(v.p,1),ns=u16(v.p+2,1),symptr=u32(v.p+8,1),nsyms=u32(v.p+12,1),opt=u16(v.p+16,1);
  if((m==0x14c||m==0x8664||m==0x1c0||m==0x1c4||m==0xaa64) && ns>0 && ns<=4096){
   size_t sh=20u+(size_t)opt, bytes=(size_t)ns*40u;
   if(!has(v,20,opt)||!has(v,sh,bytes)){out("COFF","object",pm(m),"unknown","little","rejected","truncated_section_table");return 2;}
   for(unsigned i=0;i<ns;i++){size_t q=sh+(size_t)i*40;uint32_t raw=u32(v.p+q+16,1),ptr=u32(v.p+q+20,1),rel=u32(v.p+q+24,1),nr=u16(v.p+q+32,1),line=u32(v.p+q+28,1),nl=u16(v.p+q+34,1);if(raw&&!has(v,ptr,raw)){out("COFF","object",pm(m),"unknown","little","rejected","section_raw_data_out_of_bounds");return 2;}if(nr&&!has(v,rel,(size_t)nr*10)){out("COFF","object",pm(m),"unknown","little","rejected","relocation_table_out_of_bounds");return 2;}if(nl&&!has(v,line,(size_t)nl*6)){out("COFF","object",pm(m),"unknown","little","rejected","line_number_table_out_of_bounds");return 2;}}
   if(nsyms){size_t end=(size_t)symptr+(size_t)nsyms*18;if(end<(size_t)symptr||!has(v,symptr,(size_t)nsyms*18)||!has(v,end,4)){out("COFF","object",pm(m),"unknown","little","rejected","symbol_table_out_of_bounds");return 2;}uint32_t sl=u32(v.p+end,1);if(sl<4||!has(v,end,sl)){out("COFF","object",pm(m),"unknown","little","rejected","string_table_out_of_bounds");return 2;}}
   out("COFF","object",pm(m),"unknown","little","valid_header","section_and_symbol_bounds_valid");return 0;
  }
 }
 out("unknown","unknown","unknown","unknown","unknown","rejected","unrecognized_magic");return 2;
}
int main(int c,char**a){if(c!=2){fprintf(stderr,"usage: replixor-binary-validator FILE\n");return 64;}FILE*f=fopen(a[1],"rb");if(!f){perror("open");return 66;}if(fseek(f,0,SEEK_END)){fclose(f);return 74;}long z=ftell(f);if(z<0||fseek(f,0,SEEK_SET)){fclose(f);return 74;}size_t n=(size_t)z;unsigned char*p=malloc(n?n:1);if(!p){fclose(f);return 71;}if(n&&fread(p,1,n,f)!=n){free(p);fclose(f);return 74;}fclose(f);int r=check((V){p,n});free(p);return r;}
