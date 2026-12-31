import { lazy } from "react";
import { Route, Routes } from "react-router";
import { ButtonLink } from "./components/Button";
import { Guard } from "./components/Guard";
import { Layout } from "./components/Layout";
import { Page } from "./components/Page";
import { AboutDemo, DEMO } from "./demoMode";
import { t, useLanguage } from "./language";
import { AccountPage } from "./pages/AccountPage";
import { BookingsPage } from "./pages/bookings/BookingsPage";
import { CheckPage } from "./pages/check/CheckPage";
import { ChangePassword } from "./pages/ChangePassword";
import { Deactivate } from "./pages/Deactivate";
import { Home } from "./pages/Home";
import { Reactivate } from "./pages/Reactivate";
import { Register } from "./pages/Register";
import { SignIn } from "./pages/SignIn";
import { Status } from "./pages/Status";

// These screens arrive with their first visit, so the start page opens sooner
const MapPage = lazy(async () => ({ default: (await import("./pages/map/MapPage")).MapPage }));
const SeatsPage = lazy(async () => ({ default: (await import("./pages/seats/SeatsPage")).SeatsPage }));
const CheckoutPage = lazy(async () => ({ default: (await import("./pages/bookings/CheckoutPage")).CheckoutPage }));
const TicketPage = lazy(async () => ({ default: (await import("./pages/bookings/TicketPage")).TicketPage }));
const TripPage = lazy(async () => ({ default: (await import("./pages/bookings/TripPage")).TripPage }));
const LivePage = lazy(async () => ({ default: (await import("./pages/live/LivePage")).LivePage }));
const FlightPage = lazy(async () => ({ default: (await import("./pages/live/FlightPage")).FlightPage }));
const ControlRoom = lazy(async () => ({ default: (await import("./pages/admin/ControlRoom")).ControlRoom }));
const SimulationPage = lazy(async () => ({
  default: (await import("./pages/simulation/SimulationPage")).SimulationPage,
}));
const GatePage = lazy(async () => ({ default: (await import("./pages/gate/GatePage")).GatePage }));
const Timetable = lazy(async () => ({ default: (await import("./pages/admin/Timetable")).Timetable }));
const Credits = lazy(async () => ({ default: (await import("./pages/Credits")).Credits }));
const NewFlight = lazy(async () => ({ default: (await import("./pages/admin/NewFlight")).NewFlight }));
const NewAdmin = lazy(async () => ({ default: (await import("./pages/admin/NewAdmin")).NewAdmin }));

export default function App() {
  // Nothing below remembers its last drawing, so this one line translates every screen
  useLanguage();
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
        <Route path="map" element={<Guard allow="passenger">{() => <MapPage />}</Guard>} />
        <Route path="flights/:code/seats" element={<Guard allow="passenger">{() => <SeatsPage />}</Guard>} />
        <Route
          path="checkout"
          element={
            <Guard allow="passenger">{(account) => account && <CheckoutPage passengerName={account.fullName} />}</Guard>
          }
        />
        <Route path="bookings" element={<Guard allow="passenger">{() => <BookingsPage />}</Guard>} />
        <Route path="bookings/:code" element={<Guard allow="passenger">{() => <TicketPage />}</Guard>} />
        <Route path="trips/:code" element={<Guard allow="passenger">{() => <TripPage />}</Guard>} />
        <Route path="admin/flights" element={<Guard allow="admin">{() => <Timetable />}</Guard>} />
        <Route path="admin/control" element={<Guard allow="admin">{() => <ControlRoom />}</Guard>} />
        <Route path="admin/gate/:code" element={<Guard allow="admin">{() => <GatePage />}</Guard>} />
        <Route path="admin/flights/new" element={<Guard allow="admin">{() => <NewFlight />}</Guard>} />
        <Route path="admin/users/new" element={<Guard allow="admin">{() => <NewAdmin />}</Guard>} />
        {/* What everybody can read on the walls of an airport */}
        <Route path="live" element={<LivePage />} />
        <Route path="flights/:code" element={<FlightPage />} />
        {/* Whoever wants to see how Meltemi works needs no account */}
        <Route path="simulation" element={<SimulationPage />} />
        {/* Whoever scans a ticket usually has no account */}
        <Route path="check/:token" element={<CheckPage />} />
        {/* Works without an account, and also when the rest does not */}
        <Route path="status" element={DEMO ? <AboutDemo /> : <Status />} />
        <Route path="credits" element={<Credits />} />
        <Route
          path="*"
          element={
            <Page title={t("This page does not exist")}>
              <ButtonLink to="/">{t("Go to the start page")}</ButtonLink>
            </Page>
          }
        />
      </Route>
    </Routes>
  );
}
