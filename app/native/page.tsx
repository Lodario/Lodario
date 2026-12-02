import { NativeAppEntry } from '@/components/NativeAppEntry';

export const metadata = {
  title: 'Lodario app',
  robots: { index: false, follow: false },
};

export default function NativePage() {
  return <NativeAppEntry />;
}
