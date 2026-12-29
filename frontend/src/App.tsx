import { Route, Routes } from "react-router";
import { ButtonLink } from "./components/Button";
import { Guard } from "./components/Guard";
import { Layout } from "./components/Layout";
import { Page } from "./components/Page";
import { ChangePassword } from "./pages/ChangePassword";
import { Home } from "./pages/Home";
import { Register } from "./pages/Register";
import { SignIn } from "./pages/SignIn";
import { Status } from "./pages/Status";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Guard allow="everyone">{(account) => <Home account={account} />}</Guard>} />
        <Route path="login" element={<Guard allow="visitors">{() => <SignIn />}</Guard>} />
        <Route path="register" element={<Guard allow="visitors">{() => <Register />}</Guard>} />
        <Route
          path="change-password"
          element={<Guard allow="signed-in">{(account) => account && <ChangePassword account={account} />}</Guard>}
        />
        {/* Works without an account, and also when the rest does not */}
        <Route path="status" element={<Status />} />
        <Route
          path="*"
          element={
            <Page title="This page does not exist">
              <ButtonLink to="/">Go to the start page</ButtonLink>
            </Page>
          }
        />
      </Route>
    </Routes>
  );
}
