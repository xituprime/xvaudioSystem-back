const { DateTime } = require('luxon');

function getTimezone() {
  return process.env.REPORT_TIMEZONE?.trim() || 'America/Guatemala';
}

/**
 * Rango UTC [start, end) para el día calendario en la zona indicada.
 */
function getZonedDayRange(now = new Date()) {
  const zone = getTimezone();
  const startLocal = DateTime.fromJSDate(now, { zone }).startOf('day');
  const endLocal = startLocal.plus({ days: 1 });
  return {
    start: startLocal.toUTC().toJSDate(),
    end: endLocal.toUTC().toJSDate(),
    timezone: zone,
    label: startLocal.toISODate(),
  };
}

module.exports = { getZonedDayRange, getTimezone };
