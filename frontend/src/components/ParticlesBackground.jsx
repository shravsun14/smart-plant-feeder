import React, { useEffect } from 'react';

const ParticlesBackground = () => {
  useEffect(() => {
    if (window.particlesJS) {
      window.particlesJS('particles-js', {
        particles: {
          number: { value: 100, density: { enable: true, value_area: 900 } },
          color: { value: ['#D8C2FF', '#F5A8E6', '#FFC3D2', '#B7C8FF'] },
          shape: { type: 'circle' },
          opacity: { value: 0.42, random: true },
          size: { value: 2.8, random: true },
          line_linked: {
            enable: true,
            distance: 155,
            color: '#C8A8FF',
            opacity: 0.28,
            width: 1
          },
          move: {
            enable: true,
            speed: 1.5,
            direction: 'none',
            random: false,
            straight: false,
            out_mode: 'out'
          }
        },
        interactivity: {
          detect_on: 'window',
          events: {
            onhover: { enable: true, mode: 'repulse' },
            onclick: { enable: true, mode: 'push' },
            resize: true
          },
          modes: {
            repulse: { distance: 95, duration: 0.28 },
            push: { particles_nb: 5 }
          }
        },
        retina_detect: true
      });
    }
  }, []);
  return <div id="particles-js" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: -1 }} />;
};

export default ParticlesBackground;
