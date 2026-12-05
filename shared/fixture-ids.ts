export const tenant = 'mq-acceptance-local'
export const producer = 'fixture-producer'
export const consumerIds = ['fixture-a','fixture-b'] as const
export const owners = ['message_queue','mq_test_producer','mq_test_consumer_a','mq_test_consumer_b'] as const
export type Owner = typeof owners[number]
