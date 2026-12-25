#include <signal.h>
#include <stdio.h>
#include <string.h>
int main(void){char b[32]={0};size_t n=fread(b,1,sizeof(b),stdin);if(n>=4&&!memcmp(b,"BOOM",4))raise(SIGSEGV);puts("ok");return 0;}