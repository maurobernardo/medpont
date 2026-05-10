import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import Inicio from './pages/Inicio';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Pacientes from './pages/Pacientes';
import Consultas from './pages/Consultas';
import Receitas from './pages/Receitas';
import ConsultasOnline from './pages/ConsultasOnline';
import Relatorios from './pages/Relatorios';
import FarmaciaHospitalar from './pages/FarmaciaHospitalar';
import GestaoMedicos from './pages/admin/GestaoMedicos';
import AuthPaciente from './pages/paciente/AuthPaciente';
import PacientePortal from './pages/paciente/PacientePortal';
import ConsultasOnlinePaciente from './pages/paciente/ConsultasOnlinePaciente';
import PagamentoFarmaciaReceita from './pages/paciente/PagamentoFarmaciaReceita';
import ReceitaFarmacias from './pages/paciente/ReceitaFarmacias';
import ConsultaOnline from './pages/ConsultaOnline';

function RotaProtegida({ children, perfil }) {
    const token = localStorage.getItem('token');
    const usuario = JSON.parse(localStorage.getItem('usuario'));
    if (!token) return <Navigate to="/" />;
    if (perfil && usuario?.perfil !== perfil) return <Navigate to="/dashboard" />;
    return <Layout>{children}</Layout>;
}

function RotaPaciente({ children }) {
    const token = localStorage.getItem('token_paciente');
    if (!token) return <Navigate to="/paciente/login" />;
    return children;
}

/** Sala de vídeo: se existir sessão de paciente, usa sempre modo portal (evita Layout de médico quando ambos os tokens ficam na mesma máquina). */
function RotaConsultaOnline({ children }) {
    const tokenMedico = localStorage.getItem('token');
    const tokenPaciente = localStorage.getItem('token_paciente');
    if (!tokenMedico && !tokenPaciente) return <Navigate to="/" />;
    if (tokenPaciente) return children;
    if (tokenMedico) return <Layout>{children}</Layout>;
    return children;
}

export default function App() {
    return (
        <ToastProvider>
        <BrowserRouter>
            <Routes>
                {/* Tela inicial pública */}
                <Route path="/" element={<Inicio />} />

                {/* Login geral médico/admin */}
                <Route path="/login" element={<Login />} />

                {/* Área do paciente — login e cadastro num único componente */}
                <Route path="/paciente/login"    element={<AuthPaciente />} />
                <Route path="/paciente/cadastro" element={<AuthPaciente />} />

                {/* Portal do paciente — rota protegida por token_paciente */}
                <Route path="/paciente/portal" element={
                    <RotaPaciente><PacientePortal /></RotaPaciente>
                } />
                <Route path="/paciente/pagamento-farmacia/:receitaId" element={
                    <RotaPaciente><PagamentoFarmaciaReceita /></RotaPaciente>
                } />
                <Route path="/paciente/receita-farmacias/:receitaId" element={
                    <RotaPaciente><ReceitaFarmacias /></RotaPaciente>
                } />
                <Route path="/paciente/consultas-online" element={
                    <RotaPaciente><ConsultasOnlinePaciente /></RotaPaciente>
                } />
                <Route path="/paciente/consultas_online" element={
                    <RotaPaciente><ConsultasOnlinePaciente /></RotaPaciente>
                } />
                <Route path="/consulta-online/:id" element={
                    <RotaConsultaOnline><ConsultaOnline /></RotaConsultaOnline>
                } />

                {/* Área protegida — Médico e Admin */}
                <Route path="/dashboard" element={<RotaProtegida><Dashboard /></RotaProtegida>} />
                <Route path="/pacientes"  element={<RotaProtegida><Pacientes /></RotaProtegida>} />
                <Route path="/consultas"  element={<RotaProtegida><Consultas /></RotaProtegida>} />
                <Route path="/receitas"   element={<RotaProtegida><Receitas /></RotaProtegida>} />
                <Route path="/consultas-online" element={<RotaProtegida><ConsultasOnline /></RotaProtegida>} />
                <Route path="/relatorios" element={<RotaProtegida><Relatorios /></RotaProtegida>} />
                <Route path="/farmacia-hospitalar" element={<RotaProtegida><FarmaciaHospitalar /></RotaProtegida>} />

                {/* Área exclusiva Admin */}
                <Route path="/admin/medicos" element={
                    <RotaProtegida perfil="Admin"><GestaoMedicos /></RotaProtegida>
                } />
            </Routes>
        </BrowserRouter>
        </ToastProvider>
    );
}