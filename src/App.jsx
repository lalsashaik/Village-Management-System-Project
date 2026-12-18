import { BrowserRouter } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { EmployeeAuthProvider } from './context/EmployeeAuthContext';
import { AppRoutes } from './routes/AppRoutes';
import { useSecurityDeterrents } from './hooks/useSecurityDeterrents';

export function App() {
  useSecurityDeterrents();

  return (
    <LanguageProvider>
      <EmployeeAuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </EmployeeAuthProvider>
    </LanguageProvider>
  );
}

export default App;
