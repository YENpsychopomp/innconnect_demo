// 路由表（單人模式可改，改了要同步 CONTRACT.md 第 3 節）。
import { Route, Routes } from 'react-router-dom';
import PhoneFrame from './shared/PhoneFrame';
import DemoBar from './shared/DemoBar';
import Home from './pages/Home';
import HomeScreen from './pages/customer/HomeScreen';
import Booking from './pages/customer/Booking';
import JoinGroup from './pages/customer/JoinGroup';
import Report from './pages/customer/Report';
import ApplianceDetail from './pages/customer/ApplianceDetail';
import LineChat from './pages/line/LineChat';
import StoreDashboard from './pages/dashboard/StoreDashboard';
import PrepPage from './pages/staff/PrepPage';
import Practice from './pages/staff/Practice';
import ProductHelp from './pages/qr/ProductHelp';

const phone = (el: JSX.Element) => <PhoneFrame>{el}</PhoneFrame>;

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/app" element={phone(<HomeScreen />)} />
        <Route path="/app/booking" element={phone(<Booking />)} />
        <Route path="/app/join" element={phone(<JoinGroup />)} />
        <Route path="/app/report" element={phone(<Report />)} />
        <Route path="/app/appliance/:id" element={phone(<ApplianceDetail />)} />
        <Route path="/line" element={phone(<LineChat />)} />
        <Route path="/dashboard" element={<StoreDashboard />} />
        <Route path="/staff" element={<PrepPage />} />
        <Route path="/staff/practice" element={<Practice />} />
        <Route path="/qr/:productId" element={phone(<ProductHelp />)} />
      </Routes>
      <DemoBar />
    </>
  );
}
