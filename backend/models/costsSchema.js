import mongoose from 'mongoose';

const Schema = mongoose.Schema;

// --- Import or define all sub-schemas used in costs ---
const kitComponentSchema = new Schema({
  cat: String,
  id: String,
  qty: Number
}, { _id: false });

const otherCostItemSchema = new Schema({
  id: String,
  itemName: String,
  qty: Number,
  unitPrice: Number,
  category: String,
  itemId: String,
  costType: { type: String, enum: ['isq', 'ter'], default: 'isq' },
  source: String,
  colId: String,
  linkToColId: String,
  multiplier: Number,
  kitId: String,
  items: [kitComponentSchema]
}, { _id: false });

const bdiItemSchema = new Schema({
  label: String,
  value: Number
}, { _id: false });

const generalLogItemSchema = new Schema({
  id: String,
  type: String,
  label: String,
  subtotal: Number,
  meta: Schema.Types.Mixed
}, { _id: false });

const rateioItemSchema = new Schema({
  id: String,
  description: String,
  value: Number
}, { _id: false });

const laborChargeItemSchema = new Schema({
  id: String,
  group: String,
  name: String,
  percent: Number,
  accountCode: String,
}, { _id: false });

// --- The shared costs schema ---
export const costsSchema = {
  rates: { type: Map, of: new Schema({ month: Number }, { _id: false }) },
  otherCosts: [otherCostItemSchema],
  rateio: [rateioItemSchema],
  bdi: {
    isq: [bdiItemSchema],
    ter: [bdiItemSchema]
  },
  laborChargesItems: [laborChargeItemSchema],
  pis_tax: Number,
  portal_tax: Number,
  rowLog: { type: Map, of: Schema.Types.Mixed },
  generalLog: {
    items: [generalLogItemSchema]
  }
};
