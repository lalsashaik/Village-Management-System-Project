import { BrowserRouter } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { EmployeeAuthProvider } from './context/EmployeeAuthContext';
import { FeedbackProvider } from './context/FeedbackContext';
import { AppRoutes } from './routes/AppRoutes';
import { useSecurityDeterrents } from './hooks/useSecurityDeterrents';

export function App() {
  useSecurityDeterrents();

  return (
    <LanguageProvider>
      <EmployeeAuthProvider>
        <FeedbackProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </FeedbackProvider>
      </EmployeeAuthProvider>
    </LanguageProvider>
  );
}

export default App;
