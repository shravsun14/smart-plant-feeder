import React, { useEffect, useState } from 'react';
import site from '@site';

const TopNav = () => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetch('/api/user', {
      credentials: 'include'
    })
      .then(res => {
        if (!res.ok) throw new Error('Not logged in');
        return res.json();
      })
      .then(data => {
        if (data && data.name && data.name !== 'null' && data.name.trim() !== '') {
          setUser(data);
        } else if (data && data.username && data.username !== 'null' && data.username.trim() !== '') {
          setUser({ ...data, name: data.username });
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="fixed top-8 left-1/2 -translate-x-1/2 z-50">
      <div className="animate-fade-in-down">
        <nav className="glass-panel px-4 py-2 sm:px-6 sm:py-2.5 flex justify-between items-center bg-[#0b0c10]/70 backdrop-blur-lg border border-white/10 shadow-2xl rounded-full gap-4 sm:gap-6 transition-all hover:bg-[#0b0c10]/90">
          <div className="flex items-center gap-3 sm:gap-4">
            <a href="https://shravsun.com" className="w-10 h-10 bg-brand-blurple rounded-full flex items-center justify-center font-bold text-white shadow-[0_0_15px_rgba(88,101,242,0.5)] transition-transform hover:scale-105">
              {site.nav.initial}
            </a>
            <h1 className="text-xl font-extrabold tracking-wide hidden lg:block pr-6 border-r border-white/10 whitespace-nowrap text-white">{site.nav.name}</h1>
          </div>
          <div className="flex items-center gap-3 sm:gap-6">
            <a href="https://shravsun.com" className="px-2 py-2 rounded-full text-gray-300 hover:text-white hover:bg-white/10 font-semibold transition-all text-sm sm:text-base hidden sm:block">Home</a>
            <a href="https://portfolio.shravsun.com" className="px-2 py-2 rounded-full text-gray-300 hover:text-white hover:bg-white/10 font-semibold transition-all text-sm sm:text-base hidden sm:block">Portfolio</a>
            <a href="https://services.shravsun.com" className="px-2 py-2 rounded-full text-gray-300 hover:text-white hover:bg-white/10 font-semibold transition-all text-sm sm:text-base hidden sm:block">Services</a>
            <a href="https://plant.shravsun.com" className="px-2 py-2 rounded-full text-gray-300 hover:text-white hover:bg-white/10 font-semibold transition-all text-sm sm:text-base hidden sm:block">SmartPlant</a>
            
            <a href={site.contact.linkedin} target="_blank" rel="noreferrer"
              className="flex items-center justify-center w-10 h-10 rounded-full text-gray-300 hover:text-[#0a66c2] hover:bg-white/10 transition-all text-xl" title="LinkedIn">
              <i className="ri-linkedin-fill"></i>
            </a>
            <a href={`mailto:${site.contact.email}`}
              className="flex items-center justify-center w-10 h-10 rounded-full text-gray-300 hover:text-[#ea4335] hover:bg-white/10 transition-all text-xl" title="Email">
              <i className="ri-mail-fill"></i>
            </a>
            
            {user?.name ? (
              <a href="https://auth.shravsun.com" className="ml-2 px-6 py-2.5 bg-brand-blurple/30 border border-brand-blurple/50 hover:bg-brand-blurple text-white rounded-full font-bold transition-all shadow-lg hover:shadow-brand-blurple/50 hover:scale-105 text-sm sm:text-base flex items-center gap-2 whitespace-nowrap">
                <i className="ri-user-line" /> {user.name}
              </a>
            ) : (
              <a href="https://auth.shravsun.com" className="ml-2 px-6 py-2.5 bg-brand-blurple hover:bg-brand-blurple/80 text-white rounded-full font-bold transition-all shadow-lg hover:shadow-brand-blurple/50 hover:scale-105 text-sm sm:text-base whitespace-nowrap">
                Login
              </a>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
};

export default TopNav;
