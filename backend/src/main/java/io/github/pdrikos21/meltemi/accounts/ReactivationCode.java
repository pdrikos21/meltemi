package io.github.pdrikos21.meltemi.accounts;

/** The answer to a deactivation. It is the only time that the code leaves the API. */
record ReactivationCode(String code) {

    @Override
    public String toString() {
        return "ReactivationCode[...]";
    }
}
