import { Route, Routes } from "react-router";
import { ButtonLink } from "./components/Button";
import { Guard } from "./components/Guard";
import { Layout } from "./components/Layout";
import { Page } from "./components/Page";
import { AccountPage } from "./pages/AccountPage";
import { NewAdmin } from "./pages/admin/NewAdmin";
import { NewFlight } from "./pages/admin/NewFlight";
import { Timetable } from "./pages/admin/Timetable";
import { BookingsPage } from "./pages/bookings/BookingsPage";
import { PaymentPage } from "./pages/bookings/PaymentPage";
import { TicketPage } from "./pages/bookings/TicketPage";
import { CheckPage } from "./pages/check/CheckPage";
import { ChangePassword } from "./pages/ChangePassword";
import { Deactivate } from "./pages/Deactivate";
import { Home } from "./pages/Home";
import { Reactivate } from "./pages/Reactivate";
import { Register } from "./pages/Register";
import { SeatsPage } from "./pages/seats/SeatsPage";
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
        <Route
          path="account"
          element={<Guard allow="signed-in">{(account) => account && <AccountPage account={account} />}</Guard>}
        />
        {/* Open to everyone, because the code appears when the person is already signed out */}
        <Route
          path="account/deactivate"
          element={<Guard allow="everyone">{(account) => <Deactivate account={account} />}</Guard>}
        />
        <Route path="reactivate" element={<Guard allow="visitors">{() => <Reactivate />}</Guard>} />
        <Route path="flights/:code/seats" element={<Guard allow="passenger">{() => <SeatsPage />}</Guard>} />
        <Route
          path="flights/:code/pay/:holdId"
          element={
            <Guard allow="passenger">{(account) => account && <PaymentPage passengerName={account.fullName} />}</Guard>
          }
        />
        <Route path="bookings" element={<Guard allow="passenger">{() => <BookingsPage />}</Guard>} />
        <Route path="bookings/:code" element={<Guard allow="passenger">{() => <TicketPage />}</Guard>} />
        <Route path="admin/flights" element={<Guard allow="admin">{() => <Timetable />}</Guard>} />
        <Route path="admin/flights/new" element={<Guard allow="admin">{() => <NewFlight />}</Guard>} />
        <Route path="admin/users/new" element={<Guard allow="admin">{() => <NewAdmin />}</Guard>} />
        {/* Whoever scans a ticket usually has no account */}
        <Route path="check/:token" element={<CheckPage />} />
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
