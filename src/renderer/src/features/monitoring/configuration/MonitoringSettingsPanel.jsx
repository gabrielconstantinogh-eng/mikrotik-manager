/* eslint-disable react/prop-types */
import { useState } from 'react'
import MonitoringSettingsForm from './MonitoringSettingsForm.jsx'
import MonitoringInterfaceConfiguration from './MonitoringInterfaceConfiguration.jsx'

function MonitoringSettingsPanel({ equipmentId, onSaved }) {
  const [revision, setRevision] = useState(0)
  function saved() {
    setRevision((n) => n + 1)
    onSaved?.()
  }
  return <div className="space-y-6"><MonitoringSettingsForm equipmentId={equipmentId} onSaved={saved} /><MonitoringInterfaceConfiguration equipmentId={equipmentId} revisionFromSettings={revision} /></div>
}
export default MonitoringSettingsPanel
