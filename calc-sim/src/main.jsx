import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './ConeDrainSim.jsx'
// Car Velocity Simulator: import App from './App.jsx'
// TangentScrubber: import App from './TangentScrubber.jsx'
// ImplicitExplorer: import App from './ImplicitExplorer.jsx'
// TrigWaveMachine: import App from './TrigWaveMachine.jsx'
// Piecewise ContinuityChecker: import App from './ContinuityChecker.jsx'
// QuotientSlotMachine: import App from './QuotientSlotMachine.jsx'
// ChainRuleDissector: import App from './ChainRuleDissector.jsx'
// RelatedRatesSim: import App from './RelatedRatesSim.jsx'
// CylinderFillSim: import App from './CylinderFillSim.jsx'
// ConeDrainSim: import App from './ConeDrainSim.jsx'





createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
