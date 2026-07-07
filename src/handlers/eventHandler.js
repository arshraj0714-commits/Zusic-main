/**
 * Event Loader
 * Loads all event listeners from src/events/*.js
 */
const fs = require('fs');
const path = require('path');
const { logger } = require('../utils/logger');

function loadEvents(client) {
  const eventsDir = path.join(__dirname, '..', 'events');
  if (!fs.existsSync(eventsDir)) {
    logger.warn(`Events directory not found: ${eventsDir}`);
    return;
  }

  const files = fs.readdirSync(eventsDir).filter((f) => f.endsWith('.js'));
  let count = 0;
  for (const file of files) {
    try {
      const event = require(path.join(eventsDir, file));
      if (!event.name || !event.execute) {
        logger.warn(`Skipping ${file}: missing name or execute`);
        continue;
      }
      if (event.once) {
        client.once(event.name, (...args) => event.execute(...args));
      } else {
        client.on(event.name, (...args) => event.execute(...args));
      }
      logger.info(`Loaded event: ${event.name}`);
      count++;
    } catch (err) {
      logger.error(`Failed to load event ${file}: ${err.message}`);
    }
  }
  logger.success(`Loaded ${count} events`);
}

module.exports = { loadEvents };
