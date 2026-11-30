import { Link } from 'react-router-dom';

const DEMOS = [
  {
    to: '/sampling',
    slide: 'Slide 1.7',
    title: 'Drawing Random Samples',
    text: 'Each random sample gives an estimate of the true average. Bigger samples land closer to it.',
  },
  {
    to: '/sampling-distribution',
    slide: 'Slide 2.19',
    title: 'Building the Sampling Distribution',
    text: 'Averages of repeated samples pile up into a bell shape centred on the true average, and narrow as samples grow.',
  },
  {
    to: '/null-distribution',
    slide: 'Slide 3.11',
    title: 'The Null Distribution of a Difference',
    text: 'Two samples from the same population, again and again. How often does chance alone give a gap as big as ours?',
  },
];

export default function Landing() {
  return (
    <main className="landing">
      <p className="eyebrow">HCIS Level 7 · Statistics Session 1</p>
      <h1>Live Sampling Demos</h1>
      <p className="lede">Three demos built on one simulated GP practice: days from booking an appointment to being seen.</p>
      <div className="cards">
        {DEMOS.map((d) => (
          <Link key={d.to} to={d.to} className="card">
            <span className="slide">{d.slide}</span>
            <h2>{d.title}</h2>
            <p>{d.text}</p>
            <span className="open">Open the demo</span>
          </Link>
        ))}
      </div>
      <p className="footnote">Simulated GP practice: the data are made up. Press ? on any demo for its keyboard shortcuts.</p>
    </main>
  );
}
