#include <stdio.h>
static int apply_discount(int total,int discount){return total-discount;}
static int apply_tax(int total,int tax){return total+tax;}
static int apply_fee(int total,int fee){return total-fee;}
int main(int argc,char **argv){int total=100;int discount=(argc>1)?30:10;total=apply_discount(total,discount);total=apply_tax(total,7);total=apply_fee(total,30);printf("total=%d\n",total);if(total>=50)puts("condition=true");else puts("condition=false");return total>=50?0:1;}