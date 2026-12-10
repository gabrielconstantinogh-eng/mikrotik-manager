export const provisioningService = {
  environment: () => window.api.provisioning.environment(),
  list: offset => window.api.provisioning.list(offset),
  status: id => window.api.provisioning.status(id),
  create: data => window.api.provisioning.createExport(data),
  activate: id => window.api.provisioning.activate(id),
  cancelUnused: id => window.api.provisioning.cancelUnused(id),
  decommission: (id,data) => window.api.provisioning.decommission(id,data),
  decommissionStatus: id => window.api.provisioning.decommissionStatus(id),
  maintenanceStatus: id => window.api.provisioning.maintenanceStatus(id),
  exportCleanup: id => window.api.provisioning.exportCleanup(id)
}
