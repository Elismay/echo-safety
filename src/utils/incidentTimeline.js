const isValidDate = (value) =>
  typeof value === 'string' && !Number.isNaN(new Date(value).getTime());

const createLegacyEvent = (incident, type, title, description, createdAt) => ({
  id: `legacy-${type}-${createdAt}`,
  type,
  title,
  description,
  createdAt,
  actorId: null,
  actorName: null,
  incidentId: incident.id,
});

export const buildIncidentTimeline = (incident, volunteerEvents = []) => {
  if (!incident) return [];
  const reportEvents = Array.isArray(incident.activity)
    ? incident.activity.filter(
        (event) => event && isValidDate(event.createdAt),
      )
    : [];
  const timeline = [...reportEvents];

  if (
    isValidDate(incident.createdAt) &&
    !timeline.some((event) => event.type === 'report_created')
  ) {
    timeline.push(
      createLegacyEvent(
        incident,
        'report_created',
        'Report created',
        'Incident report submitted.',
        incident.createdAt,
      ),
    );
  }

  if (
    isValidDate(incident.reviewedAt) &&
    incident.status &&
    !timeline.some((event) => event.type === 'report_status_changed')
  ) {
    timeline.push(
      createLegacyEvent(
        incident,
        'report_status_changed',
        'Status updated',
        `Report status set to ${incident.status}.`,
        incident.reviewedAt,
      ),
    );
  }

  if (
    isValidDate(incident.updatedAt) &&
    !timeline.some((event) =>
      ['admin_report_updated', 'report_updated', 'report_status_changed'].includes(event.type),
    )
  ) {
    timeline.push(
      createLegacyEvent(
        incident,
        'admin_report_updated',
        'Report updated',
        'Incident report details updated.',
        incident.updatedAt,
      ),
    );
  }

  volunteerEvents
    .filter(
      (event) =>
        event &&
        String(event.incidentId) === String(incident.id) &&
        isValidDate(event.createdAt),
    )
    .forEach((event) => timeline.push(event));

  return timeline.sort(
    (left, right) =>
      new Date(left.createdAt).getTime() -
      new Date(right.createdAt).getTime(),
  );
};
