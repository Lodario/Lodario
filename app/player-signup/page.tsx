import { PlayerSignup } from '@/components/onboarding/PlayerSignup';
import './player-signup.css';

export const metadata = { title: 'Player signup | Lodario', robots: {index:false,follow:false} };
export default function PlayerSignupExperiment() {
  return <PlayerSignup />;
}
