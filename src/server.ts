import app from './app.js';
import config from 'config';
import logger from './config/logger.js';
import { initDb } from './config/db.js';
import type { MessageProducerBroker } from './common/types/broker.js';
import { createMessageProducerBroker } from './common/factories/brokerFactory.js';

const startServer = async () => {
    const PORT: number = config.get('server.port') || 5502;
    let messageProducerBroker: MessageProducerBroker | null = null;
    try {
        await initDb();
        logger.info('Database connected successfully.');

        // Connect to Kafka
        messageProducerBroker = createMessageProducerBroker();
        await messageProducerBroker.connect();

        app.listen(PORT, () => {
            logger.info('Server listening on port', { port: PORT });
        });
    } catch (err) {
        if (err instanceof Error) {
            if (messageProducerBroker) {
                await messageProducerBroker.disconnect();
            }
            logger.error(err.message);
            logger.on('finish', () => {
                process.exit(1);
            });
        }
    }
};

await startServer();
