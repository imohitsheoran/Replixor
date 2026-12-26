#include <stdio.h>
#include <stdlib.h>
static void trace(const char *name,int before,int value,int line,const char *code){printf("RXTRACE|%s|%d|%d|%d|%s\n",name,before,value,line,code);fflush(stdout);}
int main(void){char mode=0;(void)scanf("%c",&mode);int total=100;trace("Start",0,total,13,"int total = 100;");int discount=(mode=='B')?30:10;int before=total;total-=discount;trace("Discount",before,total,15,"total -= discount;");before=total;total+=7;trace("Tax",before,total,17,"total += 7;");before=total;total-=30;trace("Fee",before,total,19,"total -= 30;");int valid=total>=50;trace("total >= 50",total,valid,20,"int valid = total >= 50;");if(!valid){volatile int *invalid=(int*)0;*invalid=1;}puts("condition=true");return 0;}
