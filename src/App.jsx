import { useEffect, useState } from 'react';
import { hasLetter } from './link';
import Maker from './Maker';
import Recipient from './Recipient';
import Sky from './Sky';

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const changed = () => setHash(window.location.hash);
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);
  return (
    <>
      <Sky />
      {hasLetter(hash) ? <Recipient key={hash} hash={hash} /> : <Maker />}
    </>
  );
}
