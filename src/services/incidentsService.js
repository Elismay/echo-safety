import {
  initializeIncidents as adapterInitializeIncidents,
  getAllIncidents as adapterGetAllIncidents,
  getIncidentById as adapterGetIncidentById,
  createIncident as adapterCreateIncident,
  updateIncident as adapterUpdateIncident,
  deleteIncident as adapterDeleteIncident,
} from '../data/adapters/incidentsAdapter';

export const initializeIncidents = async () => {
  return adapterInitializeIncidents();
};

export const getAllIncidents = async () => {
  return adapterGetAllIncidents();
};

export const getIncidentById = async (id) => {
  return adapterGetIncidentById(id);
};

export const createIncident = async (incident) => {
  return adapterCreateIncident(incident);
};

export const updateIncident = async (id, updates) => {
  return adapterUpdateIncident(id, updates);
};

export const deleteIncident = async (id) => {
  return adapterDeleteIncident(id);
};