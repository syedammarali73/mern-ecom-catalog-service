import { KafkaProducerBroker } from '../../config/kafka.js';
import type { MessageProducerBroker } from '../types/broker.js';
import config from 'config';

let messageProducer: MessageProducerBroker | null = null;

export const createMessageProducerBroker = (): MessageProducerBroker => {
    // making singletone
    if (!messageProducer) {
        messageProducer = new KafkaProducerBroker(
            'catalog-service',
            config.get('kafka.broker'),
        );
    }

    return messageProducer;
};
