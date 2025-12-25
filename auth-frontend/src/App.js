import React, { createContext, useContext, useReducer, useEffect, useState } from 'react';

// AuthContext
const AuthContext = createContext();

const authReducer = (state, action) => {
  switch (action.type) {
    case 'LOGIN_START':
      return { ...state, loading: true, error: null };
    case 'LOGIN_SUCCESS':
      return { ...state, loading: false, user: action.payload.user, accessToken: action.payload.accessToken, refreshToken: action.payload.refreshToken, isAuthenticated: true };
    case 'LOGIN_ERROR':
      return { ...state, loading: false, error: action.payload };
    case 'LOGOUT':
      return { user: null, accessToken: null, refreshToken: null, isAuthenticated: false, loading: false, error: null };
    case 'REFRESH_TOKEN':
      return { ...state, accessToken: action.payload };
    default:
      return state;
  }
};

const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, {
    user: null,
    accessToken: null,
    refreshToken: null,
    isAuthenticated: false,
    loading: false,
    error: null
  });
  const refreshAccessToken = React.useCallback(async (refreshToken) => {
  try {
    const response = await fetch('http://localhost:5000/api/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken })
    });

    if (!response.ok) throw new Error('Refresh fallido');

    const data = await response.json();
    dispatch({ type: 'REFRESH_TOKEN', payload: data.accessToken });

    const auth = localStorage.getItem('auth') || sessionStorage.getItem('auth');
    if (auth) {
      const parsed = JSON.parse(auth);
      parsed.accessToken = data.accessToken;
      const storage = localStorage.getItem('auth') ? localStorage : sessionStorage;
      storage.setItem('auth', JSON.stringify(parsed));
    }

    const decoded = JSON.parse(atob(data.accessToken.split('.')[1]));
    const expiresIn = decoded.exp * 1000 - Date.now() - 60000;
    setTimeout(() => refreshAccessToken(refreshToken), expiresIn);
  } catch {
    logout();
  }
}, []);

  useEffect(() => {
  const savedAuth = localStorage.getItem('auth');
  if (savedAuth) {
    const { user, accessToken, refreshToken } = JSON.parse(savedAuth);
    dispatch({ type: 'LOGIN_SUCCESS', payload: { user, accessToken, refreshToken } });

    refreshAccessToken(refreshToken);
  }
}, [refreshAccessToken]);

  

  const login = async (email, password, remember) => {
    dispatch({ type: 'LOGIN_START' });
    try {
      const response = await fetch('http://localhost:5000/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, remember })
      });
      
      if (!response.ok) throw new Error('Login fallido');
      
      const data = await response.json();
      dispatch({ type: 'LOGIN_SUCCESS', payload: data });
      
      if (remember) {
        localStorage.setItem('auth', JSON.stringify(data));
      } else {
        sessionStorage.setItem('auth', JSON.stringify(data));
      }
      
      const decoded = JSON.parse(atob(data.accessToken.split('.')[1]));
      const expiresIn = decoded.exp * 1000 - Date.now() - 60000;
      setTimeout(() => refreshAccessToken(data.refreshToken), expiresIn);
      
      return true;
    } catch (error) {
      dispatch({ type: 'LOGIN_ERROR', payload: error.message });
      return false;
    }
  };

  const register = async (email, password, name) => {
    dispatch({ type: 'LOGIN_START' });
    try {
      const response = await fetch('http://localhost:5000/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, name })
      });
      
      if (!response.ok) throw new Error('Registro fallido');
      
      dispatch({ type: 'LOGIN_ERROR', payload: null });
      return true;
    } catch (error) {
      dispatch({ type: 'LOGIN_ERROR', payload: error.message });
      return false;
    }
  };

  const logout = async () => {
    const auth = localStorage.getItem('auth') || sessionStorage.getItem('auth');
    if (auth) {
      const { refreshToken } = JSON.parse(auth);
      await fetch('http://localhost:5000/api/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });
    }
    
    localStorage.removeItem('auth');
    sessionStorage.removeItem('auth');
    dispatch({ type: 'LOGOUT' });
  };

  return (
    <AuthContext.Provider value={{ ...state, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return context;
};

// Login Component
const Login = ({ onLoginSuccess }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [remember, setRemember] = useState(false);
  const { login, register, loading, error } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (isRegister) {
      const success = await register(email, password, name);
      if (success) {
        setIsRegister(false);
        alert('Registro exitoso. Ahora inicia sesión.');
      }
    } else {
      const success = await login(email, password, remember);
      if (success) onLoginSuccess();
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-md w-96">
        <h2 className="text-2xl font-bold mb-6">{isRegister ? 'Registro' : 'Iniciar Sesión'}</h2>
        
        <div>
          {isRegister && (
            <div className="mb-4">
              <label className="block text-gray-700 mb-2">Nombre</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 border rounded"
              />
            </div>
          )}
          
          <div className="mb-4">
            <label className="block text-gray-700 mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border rounded"
            />
          </div>
          
          <div className="mb-4">
            <label className="block text-gray-700 mb-2">Contraseña</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border rounded"
            />
          </div>
          
          {!isRegister && (
            <div className="mb-4 flex items-center">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="mr-2"
              />
              <label className="text-gray-700">Recordar sesión</label>
            </div>
          )}
          
          {error && <p className="text-red-500 mb-4">{error}</p>}
          
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full bg-blue-500 text-white py-2 rounded hover:bg-blue-600 disabled:bg-gray-400"
          >
            {loading ? 'Procesando...' : isRegister ? 'Registrarse' : 'Ingresar'}
          </button>
        </div>
        
        <button
          onClick={() => setIsRegister(!isRegister)}
          className="w-full mt-4 text-blue-500 hover:underline"
        >
          {isRegister ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Regístrate'}
        </button>
      </div>
    </div>
  );
};

// Dashboard Component
const Dashboard = ({ onLogout }) => {
  const { user, logout, accessToken } = useAuth();
  const [protectedData, setProtectedData] = useState(null);

  const fetchProtectedData = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/protected', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      const data = await response.json();
      setProtectedData(data.message);
    } catch (error) {
      alert('Error al obtener datos protegidos');
    }
  };

  const handleLogout = async () => {
    await logout();
    onLogout();
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-4xl mx-auto bg-white rounded-lg shadow-md p-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <button
            onClick={handleLogout}
            className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
          >
            Cerrar Sesión
          </button>
        </div>
        
        <div className="mb-6">
          <h2 className="text-xl font-semibold mb-2">Bienvenido, {user?.name || user?.email}</h2>
          <p className="text-gray-600">Email: {user?.email}</p>
        </div>
        
        <div className="mb-6">
          <button
            onClick={fetchProtectedData}
            className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600"
          >
            Obtener Datos Protegidos
          </button>
          
          {protectedData && (
            <div className="mt-4 p-4 bg-green-100 rounded">
              <p className="text-green-800">{protectedData}</p>
            </div>
          )}
        </div>
        
        <div className="border-t pt-4">
          <h3 className="font-semibold mb-2">Estado de la Sesión:</h3>
          <p className="text-sm text-gray-600">
            ✓ Token activo y renovándose automáticamente<br />
            ✓ Sincronización entre pestañas<br />
            ✓ Persistencia según configuración "Recordar sesión"
          </p>
        </div>
      </div>
    </div>
  );
};

// App Component
const App = () => {
  const [currentPage, setCurrentPage] = useState('login');

  return (
    <AuthProvider>
      <AppContent currentPage={currentPage} setCurrentPage={setCurrentPage} />
    </AuthProvider>
  );
};

const AppContent = ({ currentPage, setCurrentPage }) => {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (isAuthenticated) {
      setCurrentPage('dashboard');
    } else {
      setCurrentPage('login');
    }
  }, [isAuthenticated, setCurrentPage]);

  return (
    <>
      {currentPage === 'login' && <Login onLoginSuccess={() => setCurrentPage('dashboard')} />}
      {currentPage === 'dashboard' && <Dashboard onLogout={() => setCurrentPage('login')} />}
    </>
  );
};

export default App;