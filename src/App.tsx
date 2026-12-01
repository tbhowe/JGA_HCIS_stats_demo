import { Fragment, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import NullDistributionPage from './demos/null-distribution/NullDistributionPage';
import SamplingDistributionPage from './demos/sampling-distribution/SamplingDistributionPage';
import SamplingPage from './demos/sampling/SamplingPage';
import { DEMOS } from './demos/meta';
import { UiScale, useUiScaleRoot } from './hooks/useUi';
import Landing from './pages/Landing';

/**
 * Starts the demo afresh whenever its link changes, so its starting state
 * (seed, sample size, overlays) always comes from the URL, even when a new
 * link is pasted into the same tab.
 */
function FromUrl({ children }: { children: ReactNode }) {
  const { search } = useLocation();
  return <Fragment key={search}>{children}</Fragment>;
}

export default function App() {
  const u = useUiScaleRoot();
  return (
    <UiScale.Provider value={u}>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path={DEMOS.sampling.path} element={<FromUrl><SamplingPage /></FromUrl>} />
          <Route path={DEMOS.samplingDistribution.path} element={<FromUrl><SamplingDistributionPage /></FromUrl>} />
          <Route path={DEMOS.nullDistribution.path} element={<FromUrl><NullDistributionPage /></FromUrl>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </UiScale.Provider>
  );
}
