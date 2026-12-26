#include <signal.h>
#include <stdio.h>
#include <string.h>

int main(void) {
    char input[32] = {0};
    size_t count = fread(input, 1, sizeof(input), stdin);

    if (count >= 4 && memcmp(input, "BOOM", 4) == 0) {
        raise(SIGSEGV);
    }

    puts("OK: no crash for this input");
    return 0;
}
