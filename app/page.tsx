import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowUpRight, Check, HeartPulse, ShieldCheck, Sparkles } from 'lucide-react';
import { AppLogo } from '@/components/AppLogo';
import { FeatureStory } from '@/components/landing/FeatureStory';
import { LandingAccountLink } from '@/components/landing/LandingAccountLink';
import { LandingExperience } from '@/components/landing/LandingExperience';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LandingFaq } from '@/components/landing/ProductPreviews';
import { ProductTour } from '@/components/landing/ProductTour';
import './landing.css';

const title = 'Lodario | Your game. Reimagined.';
const description = 'Your training, wellness, and football week. Together in one place. Meet Lodario, your personal training guide. Get started free during the public beta.';

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: '/' },
  openGraph: {
    title, description, url: '/', type: 'website',
    images: [{ url: '/images/football-daylight-blended-v13.webp', width: 1672, height: 941, alt: 'An open pitch. A new perspective. Lodario.' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: ['/images/football-daylight-blended-v13.webp'] },
};

const steps = [
  { number: '01', title: 'Make it yours.', copy: 'Create an account. Choose your Player or Coach workspace and set up your profile.' },
  { number: '02', title: 'Start with today.', copy: 'Check in with how you feel. Log your training. Add what’s coming next.' },
  { number: '03', title: 'See it come together.', copy: 'Build a clearer picture of your readiness, your training, and your week.' },
];

export default function LandingPage() {
  return <LandingExperience>
    <a href="#main-content" className="landing-skip-link">Skip to content</a>
    <LandingHeader />
    <main id="main-content">
      <section className="landing-hero" aria-labelledby="hero-title">
        <div className="landing-hero-media">
          <Image src="/images/football-daylight-blended-v13.webp" alt="A football player looking across a sunlit pitch, with a ball at his feet" fill priority quality={100} sizes="100vw" className="landing-hero-photo" />
          <div className="landing-hero-wash" />
          <div className="landing-hero-photo-note"><span className="landing-live-dot" />A NEW PERSPECTIVE ON THE BEAUTIFUL GAME</div>
        </div>
        <div className="landing-hero-copy landing-container">
          <span className="landing-hero-eyebrow"><span className="landing-live-dot" />YOUR PERSONAL TRAINING GUIDE</span>
          <h1 id="hero-title">YOUR GAME.<br />REIMAGINED.</h1>
          <p>Your training, wellness, and football week. Together in one place. Make every day part of your progress.</p>
          <div className="landing-hero-actions"><LandingAccountLink /><a href="#your-day" className="landing-explore-link">Step inside<ArrowDown size={17} aria-hidden="true" /></a></div>
          <span className="landing-hero-reassurance">Free public beta. No card required.</span>
        </div>
      </section>
      <div className="landing-promise-strip landing-container">
        <span><Sparkles size={18} strokeWidth={1.6} />Made for the beautiful game</span>
        <span><HeartPulse size={18} strokeWidth={1.6} />No wearable needed</span>
        <span><ShieldCheck size={18} strokeWidth={1.6} />Your own account. Your own journey.</span>
      </div>
      <section id="your-day" className="landing-section landing-container" aria-labelledby="day-title">
        <div className="landing-section-heading landing-centered" data-reveal>
          <span className="landing-eyebrow">THE EVERYDAY ADVANTAGE</span>
          <h2 id="day-title">EVERYTHING THAT<br />GOES INTO YOUR GAME.</h2>
          <p>The sessions you put in. The way you feel. What’s coming next.<br className="landing-desktop-break" /> Give them one place to come together.</p>
        </div>
        <div data-reveal><FeatureStory /></div>
      </section>
      <section id="your-workspace" className="landing-workspaces" aria-labelledby="workspaces-title">
        <div className="landing-container">
          <div className="landing-section-heading landing-centered" data-reveal>
            <span className="landing-eyebrow">A SHARED GAME. YOUR OWN PERSPECTIVE.</span>
            <h2 id="workspaces-title">YOUR GAME.<br />YOUR PEOPLE.</h2>
            <p>Play for yourself. Plan for your team. Follow a player’s journey.<br className="landing-desktop-break" /> There’s a place for your side of the game.</p>
          </div>
          <div data-reveal><ProductTour /></div>
        </div>
      </section>
      <section className="landing-editorial landing-container" aria-labelledby="rhythm-title">
        <div className="landing-editorial-copy" data-reveal>
          <span className="landing-eyebrow">FOR THE WORK YOU PUT IN</span>
          <h2 id="rhythm-title">THE LITTLE<br />THINGS.<br /><span>THE LONG GAME.</span></h2>
          <p>Progress lives in the everyday. In a check-in, a training session, a week that feels a little more organised.</p>
          <p>Lodario helps you see those moments together, so your next step has more context.</p>
          <a href="#start-free" className="landing-text-link">Find your rhythm<ArrowUpRight size={20} /></a>
        </div>
        <div className="landing-editorial-photo" data-reveal>
          <Image src="/images/football-training-matte-v13.webp" alt="A focused football player dribbling during an evening training session" fill quality={100} sizes="(max-width: 760px) 100vw, 50vw" />
          <div className="landing-editorial-photo-shade" />
          <div className="landing-editorial-caption"><span>THE AMBITION IS YOURS.</span><strong>The clarity is Lodario.</strong></div>
          <span className="landing-editorial-photo-label">EVERY DAY IS PART OF THE PICTURE.</span>
        </div>
      </section>
      <section id="start-free" className="landing-start-section" aria-labelledby="start-title">
        <div className="landing-container landing-start-grid">
          <div data-reveal>
            <span className="landing-eyebrow">A SIMPLE START. A BIGGER PICTURE.</span>
            <h2 id="start-title">MORE CLARITY.<br />ZERO COST<br /><span>TO START.</span></h2>
            <p className="landing-start-intro">Your ambition already asks a lot of you.<br />Getting started with Lodario doesn’t have to.</p>
            <ol className="landing-steps">{steps.map(({ number, title: stepTitle, copy }) => <li key={number}><span>{number}</span><div><h3>{stepTitle}</h3><p>{copy}</p></div></li>)}</ol>
          </div>
          <div className="landing-beta-card" data-reveal>
            <div className="landing-beta-card-top"><AppLogo size={36} /><span>THE LODARIO PUBLIC BETA</span><span className="landing-beta-badge">Open now</span></div>
            <h3>Your game starts here.</h3>
            <div className="landing-beta-price"><strong>€0</strong><span>during the public beta</span></div>
            <p>One connected workspace, ready for your next chapter.</p>
            <ul>{['Wellness check-ins & daily readiness', 'Training logs & workload trends', 'Your football calendar', 'Team tools for Players & Coaches'].map(benefit => <li key={benefit}><Check size={18} />{benefit}</li>)}</ul>
            <LandingAccountLink />
            <span className="landing-beta-note">No payment required. No wearable needed.</span>
            <p className="landing-beta-disclosure">Lodario is in development. The current beta is free, and features may evolve.</p>
          </div>
        </div>
      </section>
      <section id="questions" className="landing-faq-section landing-container" aria-labelledby="faq-title" data-reveal>
        <div><span className="landing-eyebrow">BEFORE YOU STEP IN</span><h2 id="faq-title">A FEW GOOD<br />QUESTIONS.</h2><p>Still need a little clarity?</p><Link href="/support" className="landing-text-link">We’re here to help<ArrowUpRight size={18} /></Link></div>
        <LandingFaq />
      </section>
      <section className="landing-final-section" aria-labelledby="final-title">
        <div className="landing-container landing-final-cta" data-reveal>
          <span className="landing-eyebrow">BRING THE AMBITION. WE’LL BRING THE BIGGER PICTURE.</span>
          <h2 id="final-title">MAKE SPACE<br />FOR YOUR GAME.</h2>
          <p>Your next chapter is yours to start.</p>
          <LandingAccountLink />
          <span className="landing-final-reassurance">Free during the public beta. Built around the beautiful game.</span>
        </div>
      </section>
    </main>
    <footer className="landing-footer">
      <div className="landing-container">
        <div className="landing-footer-top">
          <div><Link href="/" className="landing-brand" aria-label="Lodario home"><AppLogo size={30} /><span>Lodario<span className="landing-brand-dot">.</span></span></Link><p>Your personal training guide.<br />For the player you’re becoming.</p></div>
          <div className="landing-footer-links"><div><strong>YOUR GAME</strong><a href="#your-day">Discover Lodario</a><a href="#your-workspace">Your workspace</a><LandingAccountLink variant="signin" /></div><div><strong>HERE TO HELP</strong><Link href="/support">Support & contact</Link><Link href="/beta">Beta waitlist</Link><Link href="/health-disclaimer">Health disclaimer</Link></div></div>
        </div>
        <div className="landing-footer-wordmark" aria-hidden="true">Lodario<span>.</span></div>
        <div className="landing-footer-bottom"><span>© {new Date().getFullYear()} Lodario</span><nav aria-label="Legal information"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/cookies">Cookies</Link></nav><span>FOR THE LOVE OF THE GAME</span></div>
      </div>
    </footer>
  </LandingExperience>;
}
