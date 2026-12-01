import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { DEMOS, SITE, setTabTitle } from '../demos/meta';

const CARDS = [DEMOS.sampling, DEMOS.samplingDistribution, DEMOS.nullDistribution];

export default function Landing() {
  useEffect(() => setTabTitle(SITE.title), []);
  return (
    <main className="landing">
      <h1>{SITE.title}</h1>
      <p className="lede">{SITE.caption}</p>
      <div className="cards">
        {CARDS.map((d) => (
          <Link key={d.path} to={d.path} className="card">
            <h2>{d.title}</h2>
            <p>{d.caption}</p>
          </Link>
        ))}
      </div>
    </main>
  );
}
