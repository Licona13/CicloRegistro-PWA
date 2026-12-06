/**
 * Archivo: frontend/src/App.jsx
 * Qué es: Mapa de pantallas
 * Para qué sirve: Decide qué pantalla mostrar según la dirección que visite el usuario (portal público o panel administrativo).
 */

import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { NetworkProvider } from './context/NetworkContext';
import Navbar from './components/Navbar';
import ConvocatoriaPage from './pages/ConvocatoriaPage';
import InscripcionPage from './pages/InscripcionPage';
import ConsultaPage from './pages/ConsultaPage';
import LoginPage from './pages/LoginPage';
import AdminLayout from './pages/AdminLayout';
import DashboardPage from './pages/DashboardPage';
import InscripcionesAdminPage from './pages/InscripcionesAdminPage';
import PagosAdminPage from './pages/PagosAdminPage';
import KitsAdminPage from './pages/KitsAdminPage';
import ConfigAdminPage from './pages/ConfigAdminPage';
import ReportesAdminPage from './pages/ReportesAdminPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NetworkProvider>
          <Navbar />
          <main className="container">
            <Routes>
              <Route path="/" element={<ConvocatoriaPage />} />
              <Route path="/inscripcion" element={<InscripcionPage />} />
              <Route path="/consulta" element={<ConsultaPage />} />
              <Route path="/admin/login" element={<LoginPage />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="inscripciones" element={<InscripcionesAdminPage />} />
                <Route path="pagos" element={<PagosAdminPage />} />
                <Route path="kits" element={<KitsAdminPage />} />
                <Route path="configuracion" element={<ConfigAdminPage />} />
                <Route path="reportes" element={<ReportesAdminPage />} />
              </Route>
            </Routes>
          </main>
        </NetworkProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
