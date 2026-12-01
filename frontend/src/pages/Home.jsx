import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import heroBg from '../assets/cohabit.png';

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleCreateFoyer = () => {
    if (user) {
      navigate('/household/create');
    } else {
      navigate('/register');
    }
  };

  const handleJoinFoyer = () => {
    if (user) {
      navigate('/household/join');
    } else {
      navigate('/register');
    }
  };

  return (
    <div className={`app-container ${mounted ? 'mounted' : ''}`}>
      <div className="hero-frame">
        <div 
          className="hero-background" 
          style={{ backgroundImage: `url(${heroBg})` }}
        ></div>
        <div className="hero-overlay"></div>
        
        <nav className="navbar">
          <div className="nav-left">
            <div className="logo-icon"></div>
            <span className="brand-name">Cohabit</span>
          </div>
          <div className="nav-center">
            <a href="#foyers">Households</a>
            <a href="#depenses">Expenses</a>
            <a href="#taches">Tasks</a>
            <a href="#how">How it works</a>
          </div>
          <div className="nav-right">
            {user ? (
              <>
                <span className="login-link">Bonjour, {user.name} 👋</span>
                <button className="btn btn-primary-nav" onClick={logout}>Log out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="login-link">Log in</Link>
                <Link to="/register"><button className="btn btn-primary-nav">Sign up</button></Link>
              </>
            )}
          </div>
        </nav>

        <main className="hero-content">
          <div className="hero-left">
            <h1 className="hero-headline">
              <span className="text-highlight">Shared living.</span>
              <br />
              <span className="text-muted">Without the hassle.</span>
            </h1>
            <p className="hero-subheadline">
              Manage shared expenses, divide household chores and organize your shopping in one place. Make shared living easier.
            </p>
            <div className="hero-ctas">
              <button className="btn btn-primary" onClick={handleCreateFoyer}>Create a household</button>
              <button className="btn btn-secondary" onClick={handleJoinFoyer}>Join a household</button>
            </div>
          </div>

          <div className="hero-right">
            <div className="floating-card">
              <div className="card-header">
                <span className="card-badge">This month</span>
                <span className="card-title">Household balance</span>
              </div>
              <h3 className="card-subtitle">You owe Jihane 5,000 MAD </h3>
              <p className="card-location">Weekly groceries</p>
              
              <div className="avatars">
                <div className="avatar" style={{backgroundImage: 'url(https://i.pravatar.cc/150?img=33)'}}></div>
                <div className="avatar" style={{backgroundImage: 'url(https://i.pravatar.cc/150?img=11)'}}></div>
                <div className="avatar" style={{backgroundImage: 'url(https://i.pravatar.cc/150?img=47)'}}></div>
              </div>

              <div className="card-details">
                <div className="detail-item">
                  <span className="detail-label">Your task</span>
                  <span className="detail-value">Take out the trash</span>
                </div>
                <div className="detail-item">
                  <span className="detail-label">Status</span>
                  <span className="detail-value text-alert">Overdue</span>
                </div>
              </div>
              <Link to="/login" style={{textDecoration: 'none'}}><button className="btn btn-card">Settle up</button></Link>
            </div>
          </div>
        </main>

        <div className="hero-bottom-left">
          <h4>Household organizer</h4>
          <p>One place to track shared costs and organize life together.</p>
        </div>
      </div>

      <section id="how" className="how-it-works">
        <div className="section-header">
          <h2>How does it work?</h2>
          <p>Three connected tools to make shared living easier.</p>
        </div>
        
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">🏠</div>
            <h3>1. Household management</h3>
            <p>Create your household and generate a unique invitation code. Your roommates can use it to join, with a personal profile for each member.</p>
          </div>
          
          <div className="feature-card">
            <div className="feature-icon">💶</div>
            <h3>2. Shared expenses</h3>
            <p>Record a purchase and choose who shares the cost. The app calculates balances and helps you settle up.</p>
          </div>
          
          <div className="feature-card">
            <div className="feature-icon">✅</div>
            <h3>3. Tasks & shopping</h3>
            <p>Spin the wheel to assign household chores. Keep a shared shopping list and turn purchases into shared expenses.</p>
          </div>
        </div>
      </section>

      {/* NEW: Testimonials Section */}
      <section className="testimonials">
        <div className="section-header">
          <h2>They love Cohabit</h2>
          <p>See how Cohabit helps roommates live together.</p>
        </div>
        <div className="testimonials-grid">
          <div className="testimonial-card">
            <p className="quote">"No more arguments at the end of the month about who paid the electricity bill. Everything is calculated automatically!"</p>
            <div className="testimonial-author">
              <div className="avatar" style={{backgroundImage: 'url(https://i.pravatar.cc/150?img=12)'}}></div>
              <div>
                <strong>Sophie</strong>
                <span>Household of 4</span>
              </div>
            </div>
          </div>
          <div className="testimonial-card">
            <p className="quote">"The task wheel is great. Nobody can say 'I did not know it was my turn' anymore."</p>
            <div className="testimonial-author">
              <div className="avatar" style={{backgroundImage: 'url(https://i.pravatar.cc/150?img=59)'}}></div>
              <div>
                <strong>Marc</strong>
                <span>Household of 3</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* NEW: CTA Section */}
      <section className="bottom-cta">
        <div className="cta-content">
          <h2>Ready to simplify shared living?</h2>
          <p>Join roommates making shared living easier.</p>
          <Link to="/register"><button className="btn btn-primary cta-large">Get started for free</button></Link>
        </div>
      </section>

      {/* NEW: Footer */}
      <footer className="footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="logo-icon"></div>
            <span className="brand-name">Cohabit</span>
          </div>
          <div className="footer-links">
            <a href="#">Terms</a>
            <a href="#">Privacy</a>
            <a href="#">Contact</a>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; 2026 Cohabit. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
