// 路由表（單人模式可改，改了要同步 CONTRACT.md 第 3 節）。
import { Route, Routes } from 'react-router-dom';
import PhoneFrame from './shared/PhoneFrame';
import DemoBar from './shared/DemoBar';
import Home from './pages/Home';
import HomeScreen from './pages/customer/HomeScreen';
import Booking from './pages/customer/Booking';
import JoinGroup from './pages/customer/JoinGroup';
import Upload from './pages/customer/Upload';
import Report from './pages/customer/Report';
import ApplianceDetail from './pages/customer/ApplianceDetail';
import LineChat from './pages/line/LineChat';
import StoreDashboard from './pages/dashboard/StoreDashboard';
import PrepPage from './pages/staff/PrepPage';
import Practice from './pages/staff/Practice';
import ProductHelp from './pages/qr/ProductHelp';

const phone = (el: JSX.Element, aside?: JSX.Element) => <PhoneFrame aside={aside}>{el}</PhoneFrame>;

/** 手機外框旁的說明：評審不用點進冰箱頁就知道為什麼只有兩台有圖表 */
const PLUG_NOTE = (
  <>
    <b>為什麼只有冰箱、電鍋有用電圖表？</b>
    <p>冰箱、電鍋有加購智慧插座，所以報告裡只有這兩台有用電圖表；冷氣、熱水器用 220V 專用迴路，接不了插座。</p>
    <p>圖表為 ENERTALK 開放資料集實測（Shin et al., 2019），用來示範插座曲線；只顯示每日加總，不記錄作息。</p>
  </>
);

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/app" element={phone(<HomeScreen />, PLUG_NOTE)} />
        <Route path="/app/booking" element={phone(<Booking />)} />
        <Route path="/app/join" element={phone(<JoinGroup />)} />
        <Route path="/app/upload" element={phone(<Upload />)} />
        <Route path="/app/report" element={phone(<Report />, PLUG_NOTE)} />
        <Route path="/app/appliance/:id" element={phone(<ApplianceDetail />, PLUG_NOTE)} />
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
