import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import NullDistributionPage from './demos/null-distribution/NullDistributionPage';
import SamplingDistributionPage from './demos/sampling-distribution/SamplingDistributionPage';
import SamplingPage from './demos/sampling/SamplingPage';
import { UiScale, useUiScaleRoot } from './hooks/useUi';
import Landing from './pages/Landing';

export default function App() {
  const u = useUiScaleRoot();
  return (
    <UiScale.Provider value={u}>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/sampling" element={<SamplingPage />} />
          <Route path="/sampling-distribution" element={<SamplingDistributionPage />} />
          <Route path="/null-distribution" element={<NullDistributionPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </UiScale.Provider>
  );
}
