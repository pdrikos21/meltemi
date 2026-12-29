package io.github.pdrikos21.meltemi.accounts;

/** The answer to the creation of an administrator. It is the only time that the password leaves the API. */
record NewAdmin(String email, String temporaryPassword) {

    @Override
    public String toString() {
        return "NewAdmin[...]";
    }
}
