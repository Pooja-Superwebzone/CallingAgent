import React, { useEffect, useState, useMemo } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Cookies from 'js-cookie';
import { Toaster } from 'react-hot-toast';
import Sidebar from './Component/Pages/Sidebar';
import Calling from './Component/Pages/Calling';
import Loader from './Component/Pages/Loader';
import WhatsappLogs from './Component/Pages/WhatsappLogs';
import WhatsApp from './Component/Pages/WhatsApp';
import Sendcall from './Component/Pages/Sendcall';
import SubAdmin from './Component/Pages/SubAdmin';
import LoginSignup from './Component/Pages/LoginSignup';
import WhatsappTemplatesPage from './Component/Pages/whatsapptemplate';
import Callschedule from './Component/Pages/Callschedule';

import ConversationCall from './Component/Pages/ConversationCall';
import ChannelPartner from "./Component/Pages/ChannelPartner";
import ChannelPartnerUsers from "./Component/Pages/ChannelPartnerUsers";
import ChannelPartnerConnect from "./Component/Pages/ChannelPartnerConnect";
import ChannelPartnerProfile from "./Component/Pages/ChannelPartnerProfile";
import ChannelPartnerAiPack from "./Component/Pages/ChannelPartnerAiPack";
import AsaHowItWorksPage from "./Component/Pages/AsaHowItWorksPage";
import RichaHowItWorksPage from "./Component/Pages/RichaHowItWorksPage";
import TithiHowItWorksPage from "./Component/Pages/TithiHowItWorksPage";
import AdminAiPacksPage from "./Component/Pages/AdminAiPacksPage";
import AdminRedjinniQrPage from "./Component/Pages/AdminRedjinniQrPage";
import AdminCustomerCareHeadUsers from "./Component/Pages/AdminCustomerCareHeadUsers";
import AdminUsersDocuments from "./Component/Pages/AdminUsersDocuments";
import AgentsPage from './Component/Pages/AgentsPage';
import SendOmniCall from './Component/Pages/SendOmniCall';
import CreateAgentSendPage from './Component/Pages/CreateAgentSendPage';
import AgentCreatePage from './Component/Pages/AgentCreatePage';
import CallLogs from "./Component/Pages/CallLogs";
import AgentUsersPage from './Component/Pages/AgentUsersPage';
import AgentUserCreate from './Component/Pages/AgentUserCreate';
import AgentConnection from './Component/Pages/AgentConnection';
import AgentConnectionCreate from './Component/Pages/AgentConnectionCreate';
import EmailTemplateList from './Component/Pages/EmailTemplateList';
import WhatsappSendMsg from './Component/Pages/WhatsappSendMsg';
import WhatsAppInbox from './Component/Pages/whatsapp/WhatsAppInbox';
import WhatsAppTemplatesPlivo from './Component/Pages/whatsapp/WhatsAppTemplates';
import WhatsAppSend from './Component/Pages/whatsapp/WhatsAppSend';
import WhatsAppBulkSend from './Component/Pages/whatsapp/WhatsAppBulkSend';
import Perplexity from './Component/Pages/Perplexity';
import ProductOrdersPage from './Component/Pages/ProductOrdersPage';
import LandingPage, { plans as landingPlans } from './Component/Pages/LandingPage';
import ExamInfo from './Component/Pages/ExamInfo';
import ExamMcq from './Component/Pages/ExamMcq';
import CertificatePage from './Component/Pages/CertificatePage';
import AiCertificateAdminPage from "./Component/Pages/AiCertificateAdminPage";
import CertifiedAITrainingPage from './Component/Pages/CertifiedAITrainingPage';
import RichaTrialPackPage from './Component/Pages/RichaTrialPackPage';
import DemoCallPackPage from './Component/Pages/DemoCallPackPage';
import TutorialPage from './Component/Pages/TutorialPage';
import DownloadApkPage from './Component/Pages/DownloadApkPage';
import PrivacyPolicy from './Component/Pages/PrivacyPolicy';
import ContactUs from './Component/Pages/ContactUs';
import EnquiryPage from './Component/Pages/EnquiryPage';
import EnquiryDataPage from './Component/Pages/EnquiryDataPage';
import { markUserHasAuthenticated } from './Component/Pages/enquiryShared';
import MinutesPage from "./Component/Pages/MinutesPage";
import UpgradeMinutesPage from "./Component/Pages/UpgradeMinutesPage";
import TithiAiPage from "./Component/Pages/TithiAiPage";
import TithiCalendarsPage from "./Component/Pages/TithiCalendarsPage";
import ChannelPartnerMinuteTransactions from "./Component/Pages/ChannelPartnerMinuteTransactions";
import AgentsCategoryPage from "./Component/Pages/AgentsCategoryPage";
import CreateAgentTopicPage from "./Component/Pages/CreateAgentTopicPage";
import DynamicMinutePage from "./Component/Pages/DynamicMinutePage";
import LanguageKeywordsPage from "./Component/Pages/LanguageKeywordsPage";
import PaymentResultPage from "./Component/Pages/PaymentResultPage";
import CallsDashboard from "./Component/Pages/CallsDashboard";
import AssignedNumbersPage from "./Component/Pages/assignedNumbers/AssignedNumbersPage";
import TelephonyLayout from "./Component/Pages/telephony/TelephonyLayout";
import {
  AllDidsPage,
  PlivoBuyPage,
  PlivoPurchasesPage,
  TelephonyAiCallPage,
  TelephonyOverview,
  UserMappingPage,
  VobizBuyPage,
  VobizNumbersPage,
} from "./Component/Pages/telephony/TelephonyPages";
import ValueAddServicesPage from "./Component/Pages/valueAddServices/ValueAddServicesPage";
import BdeAgentsPage from "./Component/Pages/bde/BdeAgentsPage";
import BdeAgentEditPage from "./Component/Pages/bde/BdeAgentEditPage";
import LlmTxtEditorPage from "./Component/Pages/LlmTxtEditorPage";
import AdminPlanManagementPage from "./Component/Pages/AdminPlanManagementPage";
import AdminDynamicPlansPage from "./Component/Pages/AdminDynamicPlansPage";
import SalesCsiNetworkPage from "./Component/Pages/SalesCsiNetworkPage";
import { AdminP100Page, ChannelPartnerP100Page } from "./Component/Pages/P100Page";
import CsiP100NetworkPage from "./Component/Pages/CsiP100NetworkPage";
import { canAccessAdminP100, canAccessBdeAgentsPage, canAccessChannelPartnerP100, canAccessCsiP100, canAccessPlanManagement, canAccessRedjinniQr, canAccessSalesCsiNetwork } from "./utils/authRoles";

function App() {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState(false);


  const trialMinutes = useMemo(() => {
    return Number(Cookies.get('twilio_user_minute')) || 10;
  }, []);


  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get('token');
    const email = params.get('email');
    const role = params.get('role');
    const twilioUser = params.get('twilio_user');
    const emailVerified = params.get('email_verified');

    if (!token) return;

    Cookies.set('CallingAgent', token, { expires: 365, sameSite: 'Strict' });
    localStorage.setItem('ibcrmtoken', token);
    markUserHasAuthenticated();

    if (email) {
      Cookies.set('email', email, { expires: 365, sameSite: 'Strict' });
      localStorage.setItem('userEmail', email);
    }

    if (role) {
      Cookies.set('role', role, { expires: 365, sameSite: 'Strict' });
    }

    if (twilioUser) {
      Cookies.set('twilio_user', twilioUser, { expires: 365, sameSite: 'Strict' });
    }

    if (emailVerified) {
      Cookies.set('email_verified', emailVerified, { expires: 365, sameSite: 'Strict' });
    }

    const cleanUrl = `${location.pathname}${location.hash || ''}`;
    window.history.replaceState({}, document.title, cleanUrl);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 1000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const token = Cookies.get('CallingAgent') || localStorage.getItem('ibcrmtoken');
    const role = Cookies.get('role');
    const twilioUser = Cookies.get('twilio_user');
    const emailVerified = Cookies.get('email_verified') === 'true';

    const isAdminWithTwilioZero = role === 'admin' && twilioUser === '0';

    if (token) {
      markUserHasAuthenticated();
    }

    setIsAuthenticated(!!token);
    setIsEmailVerified(emailVerified || isAdminWithTwilioZero);
  }, [location.pathname]);

  if (loading) return <Loader />;

  const authed = isAuthenticated && isEmailVerified;

  return (
    <>
      <Toaster position="top-center" />
      <Routes>
        {/* Public: Landing first */}
        <Route
          path="/"
          element={
            authed ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <LandingPage />
            )
          }
        />
        {!authed &&
          landingPlans
            .filter((plan) => plan.link)
            .map((plan) => (
              <Route
                key={plan.link}
                path={`/${plan.link}`}
                element={<LandingPage />}
              />
            ))}
        <Route path="/certificate_page" element={<CertificatePage />} />

        {/* Public: Login */}
        <Route
          path="/login"
          element={
            !authed ? (
              <LoginSignup key={location.search} />
            ) : (
              <Navigate
                to="/dashboard"
                replace
                state={{ showWelcome: true, trialMinutes }}
              />
            )
          }
        />

        {/* Public: Exam info page */}
        <Route path="/exam-info" element={<ExamInfo />} />
        <Route path="/exam-start" element={<ExamMcq />} />

        {/* Public: Certified AI Training Page */}
        <Route path="/certified-ai-training" element={<CertifiedAITrainingPage />} />

        {/* Public: Richa Trial Pack Page */}
        <Route path="/richa-trial-pack" element={<RichaTrialPackPage />} />

        {/* Public: Demo Call Pack Page */}
        <Route path="/demo-call-pack" element={<DemoCallPackPage />} />

        {/* Public: Tutorial Page */}
        <Route path="/tutorial" element={<TutorialPage />} />
        <Route path="/asa-how-it-works" element={<AsaHowItWorksPage />} />
        <Route path="/richa-how-it-works" element={<RichaHowItWorksPage />} />
        <Route path="/tithi-how-it-works" element={<TithiHowItWorksPage />} />

        {/* Public: Privacy Policy */}
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />

        {/* Public: Contact Us */}
        <Route path="/contact-us" element={<ContactUs />} />

        {/* Public: Enquiry form page */}
        <Route path="/enquiry" element={<EnquiryPage />} />

        {/* Public: Cashfree payment return */}
        <Route path="/result" element={<PaymentResultPage />} />

        {/* Protected (wrapped in Sidebar) */}
        {authed && (
          <Route element={<Sidebar />}>
            <Route path="/sendcall" element={<Sendcall />} />
            <Route path="/calling" element={<Calling />} />
            <Route path="/whatsapp-logs" element={<WhatsappLogs />} />
            <Route path="/whats-app" element={<WhatsApp />} />
            <Route path="/sub-admin" element={<SubAdmin />} />
            <Route path="/whatsapp-temp" element={<WhatsappTemplatesPage />} />
            <Route path="/call-schedule" element={<Callschedule />} />
            <Route path='/call-coversation' element={<ConversationCall />} />
            <Route path="/create-agent-topic" element={<CreateAgentTopicPage />} />
            <Route path="/" element={<Navigate to="/agents" replace />} />
            <Route path="/agents_page" element={<AgentsPage />} />
            <Route path="/agents/new" element={<AgentCreatePage />} />
            <Route path="/agents/:id/edit" element={<AgentCreatePage />} />
            <Route path="/send-omni" element={<SendOmniCall />} />
            <Route path="/create-agent-send" element={<CreateAgentSendPage />} />
            <Route path="/agent-user" element={<AgentUsersPage />} />
            <Route path="/agent-new" element={<AgentUserCreate />} />
            <Route path="/agent-Connection" element={<AgentConnection />} />
            <Route path="/agent-connection/new" element={<AgentConnectionCreate />} />
            <Route path="/email-template" element={<EmailTemplateList />} />
            <Route path="/whatsapp-send-message" element={<WhatsappSendMsg />} />
            <Route path="/plivo-whatsapp/inbox" element={<WhatsAppInbox />} />
            <Route path="/plivo-whatsapp/templates" element={<WhatsAppTemplatesPlivo />} />
            <Route path="/plivo-whatsapp/send" element={<WhatsAppSend />} />
            <Route path="/plivo-whatsapp/bulk" element={<WhatsAppBulkSend />} />
            <Route path="/perplexity" element={<Perplexity />} />
            <Route path="/product-orders" element={<ProductOrdersPage />} />
            <Route path="/minutes" element={<MinutesPage />} />
            <Route path="/upgrade-minutes" element={<UpgradeMinutesPage />} />
            <Route path="/tithi-ai" element={<TithiAiPage />} />
            <Route
              path="/dynamic-minute"
              element={
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <DynamicMinutePage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/ai-certificate"
              element={
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <AiCertificateAdminPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/language"
              element={
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <LanguageKeywordsPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/admin/llm-txt"
              element={
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <LlmTxtEditorPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/download-apk"
              element={
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <DownloadApkPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route path="/call-logs" element={<CallLogs />} />
            <Route path="/channel-partner" element={<ChannelPartner />} />
            <Route path="/channel-partner-users" element={<ChannelPartnerUsers />} />
            <Route path="/channel-partner-connect" element={<ChannelPartnerConnect />} />
            <Route path="/channel-partner-profile" element={<ChannelPartnerProfile />} />
            <Route path="/channel-partner-ai-pack" element={<ChannelPartnerAiPack />} />
            <Route path="/asa-how-it-works" element={<AsaHowItWorksPage />} />
            <Route path="/richa-how-it-works" element={<RichaHowItWorksPage />} />
            <Route path="/tithi-how-it-works" element={<TithiHowItWorksPage />} />
            <Route path="/admin/ai-packs" element={<AdminAiPacksPage />} />
            <Route
              path="/admin/redjinni-qr"
              element={
                canAccessRedjinniQr() ? (
                  <AdminRedjinniQrPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/admin/customer-care-head-users"
              element={
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <AdminCustomerCareHeadUsers />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/admin/tithi-calendars"
              element={
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <TithiCalendarsPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/admin/users-documents"
              element={
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <AdminUsersDocuments />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/admin/plan-management"
              element={
                canAccessPlanManagement() ? (
                  <AdminPlanManagementPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/admin/dynamic-plans"
              element={
                canAccessPlanManagement() ? (
                  <AdminDynamicPlansPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/channel-partner/p100"
              element={
                canAccessChannelPartnerP100() ? (
                  <ChannelPartnerP100Page />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/admin/p100"
              element={
                canAccessAdminP100() ? (
                  <AdminP100Page />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/csi/p100-network"
              element={
                canAccessCsiP100() ? (
                  <CsiP100NetworkPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/sales-csi-network"
              element={
                canAccessSalesCsiNetwork() ? (
                  <SalesCsiNetworkPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/admin/enquiry-data"
              element={
                Cookies.get("role") === "admin" &&
                Cookies.get("email") === "paragshah.devac@gmail.com" ? (
                  <EnquiryDataPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/telephony"
              element={
                Cookies.get("role") === "admin" ? (
                  <TelephonyLayout />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            >
              <Route index element={<TelephonyOverview />} />
              <Route path="vobiz/buy" element={<VobizBuyPage />} />
              <Route path="vobiz/numbers" element={<VobizNumbersPage />} />
              <Route path="plivo/buy" element={<PlivoBuyPage />} />
              <Route path="plivo/purchases" element={<PlivoPurchasesPage />} />
              <Route path="dids" element={<AllDidsPage />} />
              <Route path="mapping" element={<UserMappingPage />} />
              <Route path="ai-call" element={<TelephonyAiCallPage />} />
            </Route>
            <Route
              path="/settings/assigned-numbers"
              element={
                Cookies.get("role") === "admin" ? (
                  <AssignedNumbersPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/settings/user-assigned-numbers"
              element={
                Cookies.get("role") === "admin" ? (
                  <AssignedNumbersPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/settings/buy-number"
              element={
                Cookies.get("role") === "admin" ? (
                  <AssignedNumbersPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/settings/number-purchases"
              element={
                Cookies.get("role") === "admin" ? (
                  <AssignedNumbersPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/settings/value-add-services"
              element={
                Cookies.get("role") === "admin" ? (
                  <ValueAddServicesPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/settings/buy-services"
              element={
                Cookies.get("role") === "admin" ? (
                  <ValueAddServicesPage />
                ) : (
                  <Navigate to="/agents_page" replace />
                )
              }
            />
            <Route
              path="/channel-partner-minute-transactions"
              element={<ChannelPartnerMinuteTransactions />}
            />
            <Route
              path="/bde/agents"
              element={
                canAccessBdeAgentsPage() ? (
                  <BdeAgentsPage />
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              }
            />
            <Route
              path="/bde/agents/:id/edit"
              element={
                canAccessBdeAgentsPage() ? (
                  <BdeAgentEditPage />
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              }
            />
            <Route path="/agents-category" element={<AgentsCategoryPage />} />
            <Route path="/dashboard" element={<CallsDashboard />} />
          </Route>
        )}
        {/* Catch-all */}
        <Route
          path="*"
          element={authed ? <Navigate to="/dashboard" /> : <Navigate to="/" />}
        />
      </Routes>
    </>
  );
}

export default App;
