#include <signal.h>
#include <stdlib.h>
#include <time.h>
int main(void){srand((unsigned)time(NULL));if(rand()%2)raise(SIGSEGV);return 0;}