'use client';
import { Component, type ReactNode } from 'react';

/** If WebGL or a model fails, show the still fallback instead of a broken page. */
export class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
export const canWebGL = () => { try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; } };
export const isLite = () => matchMedia('(max-width: 820px), (pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
