'use client'

import React, { useState } from 'react'
import Image from 'next/image'
import { Check, Copy, Download, Layers, FileText, Layout } from 'lucide-react'

export function BrandShowcase() {
  const [copiedColor, setCopiedColor] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'geometry' | 'applications' | 'assets'>('overview')

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedColor(text)
    setTimeout(() => setCopiedColor(null), 2000)
  }

  const brandColors = [
    { name: 'Primary Dark Navy', hex: '#070D18', usage: 'Primary typography, dark containers, symbol base', textDark: false },
    { name: 'Primary Brand Blue', hex: '#38A8E8', usage: 'Verified intelligence accent node, primary wordmark accent', textDark: true },
    { name: 'Deep Enterprise Blue', hex: '#087FBD', usage: 'Secondary hover states, active indicators', textDark: false },
    { name: 'Verified Teal', hex: '#20C997', usage: 'Data validation success states, badges', textDark: true },
    { name: 'Canvas Slate Light', hex: '#F8FAFC', usage: 'Neutral presentation background, report pages', textDark: true },
  ]

  return (
    <div className="min-h-screen bg-[#070D18] text-slate-100 font-sans selection:bg-[#38A8E8] selection:text-white">
      {/* Top Header */}
      <header className="border-b border-slate-800/80 bg-[#070D18]/90 backdrop-blur sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Image src="/brand/logo-primary-dark.svg" alt="ProductIntel Logo" width={180} height={45} priority className="h-9 w-auto" />
            <span className="hidden sm:inline-block px-3 py-1 rounded-full text-xs font-mono font-medium bg-[#38A8E8]/10 text-[#38A8E8] border border-[#38A8E8]/30">
              Brand System v2.0
            </span>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 bg-slate-900/90 p-1.5 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'overview' ? 'bg-[#38A8E8] text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Brand Identity
            </button>
            <button
              onClick={() => setActiveTab('geometry')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'geometry' ? 'bg-[#38A8E8] text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Geometric Grid
            </button>
            <button
              onClick={() => setActiveTab('applications')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'applications' ? 'bg-[#38A8E8] text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              In Context
            </button>
            <button
              onClick={() => setActiveTab('assets')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === 'assets' ? 'bg-[#38A8E8] text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Vector Assets
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-6 py-12 space-y-16">
        
        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <>
            {/* Hero Section */}
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#38A8E8]">
                <Layers className="w-4 h-4" /> Enterprise Brand Architecture
              </div>
              <h1 className="text-4xl md:text-5xl font-extrabold text-white tracking-tight">
                ProductIntel Brand Identity
              </h1>
              <p className="text-lg text-slate-400 max-w-3xl leading-relaxed">
                Industrial product intelligence platform logo. Transforming fragmented manufacturer data into structured, validated, evidence-backed enterprise intelligence.
              </p>
            </div>

            {/* Standalone Logo Lockups Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Light Background Lockup */}
              <div className="bg-[#F8FAFC] rounded-2xl p-10 border border-slate-200 flex flex-col justify-between h-[280px] shadow-xl relative overflow-hidden group">
                <div className="absolute top-4 left-4 text-xs font-mono text-slate-400 uppercase tracking-wider font-semibold">
                  Primary Lockup (Neutral Canvas)
                </div>
                <div className="flex-1 flex items-center justify-center pt-6">
                  <Image src="/brand/logo-primary.svg" alt="ProductIntel Primary Logo" width={320} height={80} className="h-16 w-auto" />
                </div>
                <div className="flex justify-between items-center text-xs text-slate-500 pt-4 border-t border-slate-200/80">
                  <span className="font-mono">#070D18 + #38A8E8</span>
                  <span className="bg-slate-200/70 px-2.5 py-1 rounded text-[11px] font-medium text-slate-700">Light Mode</span>
                </div>
              </div>

              {/* Dark Background Lockup */}
              <div className="bg-[#0B1528] rounded-2xl p-10 border border-slate-800 flex flex-col justify-between h-[280px] shadow-xl relative overflow-hidden group">
                <div className="absolute top-4 left-4 text-xs font-mono text-slate-400 uppercase tracking-wider font-semibold">
                  Primary Lockup (Dark Enterprise)
                </div>
                <div className="flex-1 flex items-center justify-center pt-6">
                  <Image src="/brand/logo-primary-dark.svg" alt="ProductIntel Dark Logo" width={320} height={80} className="h-16 w-auto" />
                </div>
                <div className="flex justify-between items-center text-xs text-slate-400 pt-4 border-t border-slate-800">
                  <span className="font-mono">#FFFFFF + #38A8E8</span>
                  <span className="bg-slate-800 px-2.5 py-1 rounded text-[11px] font-medium text-slate-300">Dark Mode</span>
                </div>
              </div>
            </div>

            {/* Standalone Symbol & Monochrome Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Standalone Symbol - Light */}
              <div className="bg-[#F8FAFC] rounded-2xl p-6 border border-slate-200 flex flex-col justify-between items-center h-[220px]">
                <span className="text-xs font-mono text-slate-400 uppercase self-start">Standalone Symbol</span>
                <Image src="/brand/symbol-mark.svg" alt="Symbol Mark" width={72} height={72} className="h-16 w-16" />
                <span className="text-xs font-medium text-slate-600 font-mono">symbol-mark.svg</span>
              </div>

              {/* Standalone Symbol - Dark */}
              <div className="bg-[#0B1528] rounded-2xl p-6 border border-slate-800 flex flex-col justify-between items-center h-[220px]">
                <span className="text-xs font-mono text-slate-400 uppercase self-start">Symbol Dark</span>
                <Image src="/brand/symbol-mark-dark.svg" alt="Symbol Mark Dark" width={72} height={72} className="h-16 w-16" />
                <span className="text-xs font-medium text-slate-400 font-mono">symbol-mark-dark.svg</span>
              </div>

              {/* Monochrome Dark */}
              <div className="bg-[#F8FAFC] rounded-2xl p-6 border border-slate-200 flex flex-col justify-between items-center h-[220px]">
                <span className="text-xs font-mono text-slate-400 uppercase self-start">Single-Color Navy</span>
                <Image src="/brand/logo-monochrome-dark.svg" alt="Monochrome Dark" width={220} height={55} className="h-10 w-auto" />
                <span className="text-xs font-medium text-slate-600 font-mono">100% #070D18</span>
              </div>

              {/* Monochrome White */}
              <div className="bg-[#070D18] rounded-2xl p-6 border border-slate-800 flex flex-col justify-between items-center h-[220px]">
                <span className="text-xs font-mono text-slate-400 uppercase self-start">Single-Color White</span>
                <Image src="/brand/logo-monochrome-white.svg" alt="Monochrome White" width={220} height={55} className="h-10 w-auto" />
                <span className="text-xs font-medium text-slate-400 font-mono">100% #FFFFFF</span>
              </div>
            </div>

            {/* Brand Color System */}
            <div className="space-y-6 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-white">Color Palette System</h2>
                  <p className="text-sm text-slate-400">Strictly restrained palette engineered for clarity, enterprise trust, and data legibility.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {brandColors.map((color) => (
                  <div key={color.hex} className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex flex-col justify-between p-4 space-y-4">
                    <div 
                      className="h-24 rounded-lg w-full shadow-inner flex items-center justify-center cursor-pointer transition-transform hover:scale-[1.02]"
                      style={{ backgroundColor: color.hex }}
                      onClick={() => copyToClipboard(color.hex)}
                    >
                      <span className={`text-xs font-mono font-bold px-2 py-1 rounded ${color.textDark ? 'text-slate-900 bg-white/70' : 'text-white bg-black/40'}`}>
                        {color.hex}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm text-white">{color.name}</h4>
                      <p className="text-xs text-slate-400 mt-1 leading-snug">{color.usage}</p>
                    </div>
                    <button
                      onClick={() => copyToClipboard(color.hex)}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg transition-colors font-mono"
                    >
                      {copiedColor === color.hex ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedColor === color.hex ? 'Copied' : 'Copy HEX'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Scale & Favicon Tests */}
            <div className="bg-slate-900/60 rounded-2xl border border-slate-800 p-8 space-y-6">
              <div>
                <h3 className="text-xl font-bold text-white">Favicon & Scalability Matrix</h3>
                <p className="text-sm text-slate-400">The mark is engineered on an 8x8 precision grid to maintain total clarity at 16x16px browser tab size.</p>
              </div>

              <div className="flex flex-wrap items-end gap-10 pt-4">
                {/* 128px */}
                <div className="flex flex-col items-center gap-3">
                  <div className="w-32 h-32 bg-[#070D18] border border-slate-700 rounded-2xl flex items-center justify-center shadow-lg">
                    <Image src="/brand/symbol-mark-dark.svg" alt="128px mark" width={96} height={96} />
                  </div>
                  <span className="text-xs font-mono text-slate-400">128 × 128px</span>
                </div>

                {/* 64px */}
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 bg-[#070D18] border border-slate-700 rounded-xl flex items-center justify-center shadow-lg">
                    <Image src="/brand/symbol-mark-dark.svg" alt="64px mark" width={48} height={48} />
                  </div>
                  <span className="text-xs font-mono text-slate-400">64 × 64px</span>
                </div>

                {/* 32px */}
                <div className="flex flex-col items-center gap-3">
                  <div className="w-8 h-8 bg-[#070D18] border border-slate-700 rounded-lg flex items-center justify-center">
                    <Image src="/brand/symbol-mark-dark.svg" alt="32px mark" width={24} height={24} />
                  </div>
                  <span className="text-xs font-mono text-slate-400">32 × 32px</span>
                </div>

                {/* 24px Sidebar Icon */}
                <div className="flex flex-col items-center gap-3">
                  <div className="w-6 h-6 bg-[#070D18] border border-slate-700 rounded flex items-center justify-center">
                    <Image src="/brand/symbol-mark-dark.svg" alt="24px mark" width={18} height={18} />
                  </div>
                  <span className="text-xs font-mono text-slate-400">24 × 24px (Sidebar)</span>
                </div>

                {/* 16px Browser Tab Preview */}
                <div className="flex flex-col items-center gap-3">
                  <div className="bg-slate-800 px-4 py-2 rounded-t-lg border-t border-x border-slate-700 flex items-center gap-2">
                    <Image src="/favicon.svg" alt="Browser Tab Favicon" width={16} height={16} className="w-4 h-4" />
                    <span className="text-xs text-slate-300 font-sans">ProductIntel | Platform</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">16 × 16px (Favicon Tab)</span>
                </div>
              </div>
            </div>
          </>
        )}

        {/* GEOMETRY TAB */}
        {activeTab === 'geometry' && (
          <div className="space-y-10">
            <div>
              <h2 className="text-3xl font-extrabold text-white">Geometric Construction & Concept Rationale</h2>
              <p className="text-slate-400 mt-2 max-w-3xl">
                The ProductIntel mark is constructed from 5 precision vector blocks operating on a balanced grid. It converts raw inputs into a unified intelligence column.
              </p>
            </div>

            {/* Construction Diagram Canvas */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 relative overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
                {/* SVG Grid Diagram */}
                <div className="bg-[#070D18] p-8 rounded-xl border border-slate-800 flex items-center justify-center relative">
                  {/* Grid Lines Overlay */}
                  <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:16px_16px] opacity-40 rounded-xl" />
                  
                  <div className="relative z-10 scale-125">
                    <svg width="200" height="200" viewBox="0 0 100 100" fill="none">
                      {/* Grid Guidelines */}
                      <line x1="16" y1="0" x2="16" y2="100" stroke="#38A8E8" strokeWidth="0.5" strokeDasharray="2 2" opacity="0.4" />
                      <line x1="54" y1="0" x2="54" y2="100" stroke="#38A8E8" strokeWidth="0.5" strokeDasharray="2 2" opacity="0.4" />
                      <line x1="72" y1="0" x2="72" y2="100" stroke="#38A8E8" strokeWidth="0.5" strokeDasharray="2 2" opacity="0.4" />
                      
                      {/* Shape Elements */}
                      <rect x="16" y="16" width="56" height="18" rx="5" fill="#FFFFFF" opacity="0.9" />
                      <rect x="54" y="16" width="18" height="68" rx="5" fill="#FFFFFF" opacity="0.9" />
                      <rect x="16" y="41" width="14" height="18" rx="4" fill="#FFFFFF" opacity="0.9" />
                      <rect x="34" y="41" width="16" height="18" rx="4" fill="#38A8E8" />
                      <rect x="16" y="66" width="22" height="18" rx="4" fill="#FFFFFF" opacity="0.9" />

                      {/* Dimension Labels */}
                      <text x="8" y="27" fill="#38A8E8" fontSize="6" fontFamily="monospace">18px</text>
                      <text x="8" y="52" fill="#38A8E8" fontSize="6" fontFamily="monospace">18px</text>
                      <text x="8" y="77" fill="#38A8E8" fontSize="6" fontFamily="monospace">18px</text>
                    </svg>
                  </div>
                </div>

                {/* Concept Points */}
                <div className="space-y-6">
                  <div className="flex gap-4 items-start">
                    <div className="w-8 h-8 rounded-lg bg-[#38A8E8]/10 text-[#38A8E8] border border-[#38A8E8]/30 flex items-center justify-center shrink-0 font-mono text-sm font-bold">1</div>
                    <div>
                      <h4 className="font-bold text-white text-base">Signal → Structure (Data Stream Inputs)</h4>
                      <p className="text-sm text-slate-400 mt-1">
                        Three horizontal bars on the left represent fragmented product data, manufacturer specifications, and unverified data feeds entering the intelligence system.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4 items-start">
                    <div className="w-8 h-8 rounded-lg bg-[#38A8E8]/10 text-[#38A8E8] border border-[#38A8E8]/30 flex items-center justify-center shrink-0 font-mono text-sm font-bold">2</div>
                    <div>
                      <h4 className="font-bold text-white text-base">The Intelligence Datum (&quot;I&quot; Pillar)</h4>
                      <p className="text-sm text-slate-400 mt-1">
                        A solid vertical column on the right anchors the entire mark. It represents the single source of truth, structured data validation, and enterprise stability.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4 items-start">
                    <div className="w-8 h-8 rounded-lg bg-[#38A8E8]/10 text-[#38A8E8] border border-[#38A8E8]/30 flex items-center justify-center shrink-0 font-mono text-sm font-bold">3</div>
                    <div>
                      <h4 className="font-bold text-white text-base">Verified Accent Node</h4>
                      <p className="text-sm text-slate-400 mt-1">
                        The vivid Brand Blue (`#38A8E8`) square is positioned at the precise intersection where data becomes verified intelligence, drawing immediate optical focus.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4 items-start">
                    <div className="w-8 h-8 rounded-lg bg-[#38A8E8]/10 text-[#38A8E8] border border-[#38A8E8]/30 flex items-center justify-center shrink-0 font-mono text-sm font-bold">4</div>
                    <div>
                      <h4 className="font-bold text-white text-base">&quot;P&quot; + &quot;I&quot; Integrated Monogram</h4>
                      <p className="text-sm text-slate-400 mt-1">
                        The upper loop and right pillar construct the letter &quot;P&quot; (Product), while the right pillar and inner negative space emphasize &quot;I&quot; (Intel).
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* APPLICATIONS TAB */}
        {activeTab === 'applications' && (
          <div className="space-y-12">
            <div>
              <h2 className="text-3xl font-extrabold text-white">Real-World Enterprise Applications</h2>
              <p className="text-slate-400 mt-2">Demonstrating logo lockups in real application environments.</p>
            </div>

            {/* 1. Website Header Application */}
            <div className="space-y-3">
              <h4 className="text-sm font-mono text-slate-400 uppercase tracking-wider">Application 1: Enterprise Web Application Navigation Header</h4>
              <div className="bg-[#070D18] border border-slate-800 rounded-xl p-4 flex items-center justify-between shadow-2xl">
                <div className="flex items-center gap-8">
                  <Image src="/brand/logo-primary-dark.svg" alt="Header Logo" width={160} height={40} className="h-8 w-auto" />
                  <nav className="hidden md:flex gap-6 text-sm font-medium text-slate-300">
                    <span className="text-[#38A8E8]">Catalog Intelligence</span>
                    <span className="hover:text-white cursor-pointer">Manufacturer Feeds</span>
                    <span className="hover:text-white cursor-pointer">Validation Rules</span>
                    <span className="hover:text-white cursor-pointer">Analytics</span>
                  </nav>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs bg-slate-800 text-slate-300 px-3 py-1.5 rounded-lg border border-slate-700">API Docs</span>
                  <button className="bg-[#38A8E8] text-white text-xs font-semibold px-4 py-2 rounded-lg">Launch Console</button>
                </div>
              </div>
            </div>

            {/* 2. SaaS Collapsible Sidebar Application */}
            <div className="space-y-3">
              <h4 className="text-sm font-mono text-slate-400 uppercase tracking-wider">Application 2: SaaS Collapsible Sidebar Navigation</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Expanded Sidebar Preview */}
                <div className="bg-[#0B1528] border border-slate-800 rounded-xl p-6 space-y-6">
                  <div className="text-xs font-mono text-slate-500">Expanded Sidebar (15rem)</div>
                  <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                    <Image src="/brand/logo-primary-dark.svg" alt="Sidebar Expanded Logo" width={150} height={38} className="h-7 w-auto" />
                  </div>
                  <div className="space-y-2 text-xs font-medium text-slate-400">
                    <div className="p-2.5 rounded-lg bg-[#38A8E8]/10 text-[#38A8E8] font-semibold flex items-center gap-3">
                      <Layout className="w-4 h-4" /> Intelligence Overview
                    </div>
                    <div className="p-2.5 rounded-lg hover:bg-slate-800/60 flex items-center gap-3">
                      <FileText className="w-4 h-4" /> Data Validation Queue
                    </div>
                  </div>
                </div>

                {/* Collapsed Sidebar Icon Preview */}
                <div className="bg-[#0B1528] border border-slate-800 rounded-xl p-6 space-y-6">
                  <div className="text-xs font-mono text-slate-500">Collapsed Icon Mode (3rem)</div>
                  <div className="flex items-center justify-start pb-4 border-b border-slate-800">
                    <div className="w-9 h-9 bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-center">
                      <Image src="/brand/symbol-mark-dark.svg" alt="Collapsed Mark" width={22} height={22} />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="w-9 h-9 rounded-lg bg-[#38A8E8]/10 text-[#38A8E8] flex items-center justify-center">
                      <Layout className="w-4 h-4" />
                    </div>
                    <div className="w-9 h-9 rounded-lg hover:bg-slate-800 text-slate-400 flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Executive PDF Report Header */}
            <div className="space-y-3">
              <h4 className="text-sm font-mono text-slate-400 uppercase tracking-wider">Application 3: Executive Intelligence PDF Export Header</h4>
              <div className="bg-[#F8FAFC] text-slate-900 border border-slate-300 rounded-xl p-8 shadow-xl space-y-6">
                <div className="flex justify-between items-start pb-6 border-b border-slate-300">
                  <div>
                    <Image src="/brand/logo-primary.svg" alt="PDF Report Logo" width={180} height={45} className="h-9 w-auto" />
                    <p className="text-xs text-slate-500 mt-2 font-mono">CONFIDENTIAL EXECUTIVE PRODUCT INTELLIGENCE AUDIT</p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-800 font-semibold text-xs rounded-full">
                      ✓ Evidence Verified
                    </span>
                    <p className="text-xs text-slate-500 mt-1 font-mono">Report ID: PI-2026-8849</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 pt-2">
                  <div className="bg-white p-4 rounded-lg border border-slate-200">
                    <div className="text-xs text-slate-500 uppercase font-mono">Data Completeness</div>
                    <div className="text-2xl font-bold text-[#070D18] mt-1">99.4%</div>
                  </div>
                  <div className="bg-white p-4 rounded-lg border border-slate-200">
                    <div className="text-xs text-slate-500 uppercase font-mono">Verified Records</div>
                    <div className="text-2xl font-bold text-[#38A8E8] mt-1">14,280 SKUs</div>
                  </div>
                  <div className="bg-white p-4 rounded-lg border border-slate-200">
                    <div className="text-xs text-slate-500 uppercase font-mono">Compliance Audit</div>
                    <div className="text-2xl font-bold text-emerald-600 mt-1">Passed</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ASSETS TAB */}
        {activeTab === 'assets' && (
          <div className="space-y-8">
            <div>
              <h2 className="text-3xl font-extrabold text-white">Brand Asset Library & Downloads</h2>
              <p className="text-slate-400 mt-2">Scalable SVG files ready for web, mobile, documentation, and print.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Asset Item 1 */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#F8FAFC] rounded-lg border border-slate-300 flex items-center justify-center p-2">
                    <Image src="/brand/logo-primary.svg" alt="Primary Logo" width={32} height={32} className="w-full h-auto" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">logo-primary.svg</h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">Primary Lockup (Light Canvas)</p>
                  </div>
                </div>
                <a href="/brand/logo-primary.svg" download className="flex items-center gap-2 text-xs font-semibold bg-[#38A8E8] hover:bg-[#087FBD] text-white px-4 py-2.5 rounded-lg transition-colors">
                  <Download className="w-4 h-4" /> SVG
                </a>
              </div>

              {/* Asset Item 2 */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#070D18] rounded-lg border border-slate-700 flex items-center justify-center p-2">
                    <Image src="/brand/logo-primary-dark.svg" alt="Primary Dark Logo" width={32} height={32} className="w-full h-auto" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">logo-primary-dark.svg</h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">Primary Lockup (Dark Background)</p>
                  </div>
                </div>
                <a href="/brand/logo-primary-dark.svg" download className="flex items-center gap-2 text-xs font-semibold bg-[#38A8E8] hover:bg-[#087FBD] text-white px-4 py-2.5 rounded-lg transition-colors">
                  <Download className="w-4 h-4" /> SVG
                </a>
              </div>

              {/* Asset Item 3 */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#F8FAFC] rounded-lg border border-slate-300 flex items-center justify-center p-2">
                    <Image src="/brand/symbol-mark.svg" alt="Symbol Mark" width={32} height={32} className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">symbol-mark.svg</h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">Standalone Symbol (Light Theme)</p>
                  </div>
                </div>
                <a href="/brand/symbol-mark.svg" download className="flex items-center gap-2 text-xs font-semibold bg-[#38A8E8] hover:bg-[#087FBD] text-white px-4 py-2.5 rounded-lg transition-colors">
                  <Download className="w-4 h-4" /> SVG
                </a>
              </div>

              {/* Asset Item 4 */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#070D18] rounded-lg border border-slate-700 flex items-center justify-center p-2">
                    <Image src="/brand/symbol-mark-dark.svg" alt="Symbol Dark" width={32} height={32} className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">symbol-mark-dark.svg</h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">Standalone Symbol (Dark Theme)</p>
                  </div>
                </div>
                <a href="/brand/symbol-mark-dark.svg" download className="flex items-center gap-2 text-xs font-semibold bg-[#38A8E8] hover:bg-[#087FBD] text-white px-4 py-2.5 rounded-lg transition-colors">
                  <Download className="w-4 h-4" /> SVG
                </a>
              </div>

              {/* Asset Item 5 */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#F8FAFC] rounded-lg border border-slate-300 flex items-center justify-center p-2">
                    <Image src="/brand/logo-monochrome-dark.svg" alt="Monochrome Dark" width={32} height={32} className="w-full h-auto" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">logo-monochrome-dark.svg</h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">Single-Color Solid Dark Navy</p>
                  </div>
                </div>
                <a href="/brand/logo-monochrome-dark.svg" download className="flex items-center gap-2 text-xs font-semibold bg-[#38A8E8] hover:bg-[#087FBD] text-white px-4 py-2.5 rounded-lg transition-colors">
                  <Download className="w-4 h-4" /> SVG
                </a>
              </div>

              {/* Asset Item 6 */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#070D18] rounded-lg border border-slate-700 flex items-center justify-center p-2">
                    <Image src="/brand/logo-monochrome-white.svg" alt="Monochrome White" width={32} height={32} className="w-full h-auto" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-sm">logo-monochrome-white.svg</h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">Single-Color Pure White</p>
                  </div>
                </div>
                <a href="/brand/logo-monochrome-white.svg" download className="flex items-center gap-2 text-xs font-semibold bg-[#38A8E8] hover:bg-[#087FBD] text-white px-4 py-2.5 rounded-lg transition-colors">
                  <Download className="w-4 h-4" /> SVG
                </a>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
