process.env.JWT_SECRET = 'test';

const assert = require('node:assert/strict');
const test = require('node:test');
const mongoose = require('mongoose');
const orderModel = require('../lib/getOrderModel');
const User = require('../models/User');
const Order = mongoose.model('OrderStatusFixture', require('../models/orderSchema'));

test('reklamacja przechodzi przez integrację i jest dostępna w filtrze planera', async (t) => {
  const companyId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const stored = [];
  t.mock.method(User, 'findOne', () => ({ lean: async () => ({ _id: userId }) }));
  t.mock.method(orderModel, 'getOrderModel', async () => ({
    async create(payload) {
      const order = new Order(payload);
      await order.validate();
      stored.push(order);
      return order;
    },
    find(filter) {
      const statuses = filter.status?.$in ?? [filter.status];
      return { sort: async () => stored.filter((order) => statuses.includes(order.status)) };
    },
    async findOneAndUpdate(filter, update) {
      assert.equal(String(filter.userId), String(userId));
      const order = stored.find((item) => String(item._id) === filter._id);
      Object.assign(order, update);
      await order.validate();
      return order;
    },
  }));
  const integration = require('../routes/integration.routes');
  const orders = require('../routes/orders.routes');
  const invoke = async (router, method, path, request) => {
    const handler = router.stack.find((layer) => layer.route?.path === path && layer.route.methods[method]).route.stack.at(-1).handle;
    let response;
    const res = { status() { return this; }, json(value) { response = value; } };
    await handler(request, res, (error) => { throw error; });
    return response;
  };

  for (const status of ['nowe', 'reklamacja', 'dostarczone', 'w_trasie']) {
    await invoke(integration, 'post', '/', { company: { _id: companyId }, body: { title: status, status } });
  }
  const user = { id: userId, companyId, role: 'user' };
  const plannable = await invoke(orders, 'get', '/', { user, query: { status: 'nowe,reklamacja' } });
  assert.deepEqual(plannable.map(({ status }) => status), ['nowe', 'reklamacja']);
  const single = await invoke(orders, 'get', '/', { user, query: { status: 'reklamacja' } });
  assert.deepEqual(single.map(({ status }) => status), ['reklamacja']);
  const patched = await invoke(orders, 'patch', '/:id/status', {
    user, params: { id: String(stored[2]._id) }, body: { status: 'reklamacja' },
  });
  assert.equal(patched.status, 'reklamacja');
});
