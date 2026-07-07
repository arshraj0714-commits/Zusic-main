/**
 * Pretty logger using chalk
 */
const chalk = require('chalk');

const ts = () => new Date().toISOString().split('T')[1].replace('Z', '');

const logger = {
  info:    (msg) => console.log(chalk.cyan(`[${ts()}] [INFO] `) + msg),
  success: (msg) => console.log(chalk.green(`[${ts()}] [OK]   `) + msg),
  warn:    (msg) => console.log(chalk.yellow(`[${ts()}] [WARN] `) + msg),
  error:   (msg) => console.log(chalk.red(`[${ts()}] [ERR]  `) + msg),
  debug:   (msg) => {
    if (process.env.NODE_ENV !== 'production') {
      console.log(chalk.gray(`[${ts()}] [DBG]  `) + msg);
    }
  },
};

module.exports = { logger };
