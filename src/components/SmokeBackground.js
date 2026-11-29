import React from 'react';
import './SmokeBackground.css';

const SmokeBackground = () => (
  <div className="smoke-canvas" aria-hidden="true">
    <div className="smoke-plume smoke-plume--1" />
    <div className="smoke-plume smoke-plume--2" />
    <div className="smoke-plume smoke-plume--3" />
    <div className="smoke-plume smoke-plume--4" />
    <div className="smoke-veil" />
  </div>
);

export default SmokeBackground;
