import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import RutaProtegida from './components/RutaProtegida';

import Login from './pages/Login';
import MisPases from './pages/MisPases';
import NuevoPase from './pages/NuevoPase';
import Escaner from './pages/Escaner';
import Presencia from './pages/Presencia';
import Alertas from './pages/Alertas';
import Bitacora from './pages/Bitacora';
import Analitica from './pages/Analitica';
import Usuarios from './pages/Usuarios';
import Viviendas from './pages/Viviendas';

// Redirección raíz inteligente según rol
function RedireccionRaiz() {
  const { usuario, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (!usuario) {
    return <Navigate to="/login" replace />;
  }

  switch (usuario.rol) {
    case 'RESIDENTE':
      return <Navigate to="/mis-pases" replace />;
    case 'GUARDIA':
      return <Navigate to="/escaner" replace />;
    case 'ADMIN':
      return <Navigate to="/presencia" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Ruta pública */}
          <Route path="/login" element={<Login />} />

          {/* Rutas autenticadas dentro de Layout */}
          <Route
            element={
              <RutaProtegida>
                <Layout />
              </RutaProtegida>
            }
          >
            {/* Raíz dinámica */}
            <Route path="/" element={<RedireccionRaiz />} />

            {/* Rutas RESIDENTE */}
            <Route
              path="/mis-pases"
              element={
                <RutaProtegida roles={['RESIDENTE']}>
                  <MisPases />
                </RutaProtegida>
              }
            />
            <Route
              path="/nuevo-pase"
              element={
                <RutaProtegida roles={['RESIDENTE']}>
                  <NuevoPase />
                </RutaProtegida>
              }
            />

            {/* Rutas GUARDIA */}
            <Route
              path="/escaner"
              element={
                <RutaProtegida roles={['GUARDIA']}>
                  <Escaner />
                </RutaProtegida>
              }
            />

            {/* Rutas compartidas GUARDIA y ADMIN */}
            <Route
              path="/presencia"
              element={
                <RutaProtegida roles={['GUARDIA', 'ADMIN']}>
                  <Presencia />
                </RutaProtegida>
              }
            />
            <Route
              path="/alertas"
              element={
                <RutaProtegida roles={['GUARDIA', 'ADMIN']}>
                  <Alertas />
                </RutaProtegida>
              }
            />

            {/* Rutas exclusivas ADMIN */}
            <Route
              path="/bitacora"
              element={
                <RutaProtegida roles={['ADMIN']}>
                  <Bitacora />
                </RutaProtegida>
              }
            />
            <Route
              path="/analitica"
              element={
                <RutaProtegida roles={['ADMIN']}>
                  <Analitica />
                </RutaProtegida>
              }
            />
            <Route
              path="/usuarios"
              element={
                <RutaProtegida roles={['ADMIN']}>
                  <Usuarios />
                </RutaProtegida>
              }
            />
            <Route
              path="/viviendas"
              element={
                <RutaProtegida roles={['ADMIN']}>
                  <Viviendas />
                </RutaProtegida>
              }
            />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </AuthProvider>
      </BrowserRouter>
  );
}
