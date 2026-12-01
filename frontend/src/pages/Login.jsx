import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { apiFetch } from '../services/api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { login } = useAuth();
  const { setHouseholdData, clearHousehold } = useHousehold();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    
    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        login(data); // saves user to AuthContext + localStorage

        // If user already has a household, fetch it and its members
        if (data.householdId) {
          try {
            const [householdRes, membersRes] = await Promise.all([
              apiFetch(`http://localhost:8081/api/households/${data.householdId}`),
              apiFetch(`http://localhost:8081/api/households/${data.householdId}/members`),
            ]);
            const household = householdRes.ok ? await householdRes.json() : { id: data.householdId };
            const members = membersRes.ok ? await membersRes.json() : [];
            setHouseholdData(household, members);
          } catch (_) {
            // silently ignore — user will just have empty members until refresh
          }
          navigate('/dashboard');
        } else {
          clearHousehold();
          navigate('/household/join');
        }
      } else {
        setError(data.error || 'Incorrect email or password.');
      }
    } catch (err) {
      setError('Could not connect to the server.');
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <Link to="/" className="auth-logo">
            <div className="logo-icon"></div>
            <span className="brand-name">Cohabit</span>
          </Link>
          <h2>Welcome back!</h2>
          <p>Log in to your household.</p>
        </div>
        
        {error && <div className="auth-error">{error}</div>}
        
        <form onSubmit={handleLogin} className="auth-form">
          <div className="form-group">
            <label>Email</label>
            <input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required 
              placeholder="you@example.com"
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input 
              type="password" 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              required 
              placeholder="••••••••"
            />
          </div>
          <button type="submit" className="btn btn-primary auth-submit">Log in</button>
        </form>

        <div className="auth-footer">
          <p>Do not have an account? <Link to="/register">Sign up</Link></p>
        </div>
      </div>
    </div>
  );
}
