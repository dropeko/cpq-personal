import mongoose from 'mongoose';

const Schema = mongoose.Schema;

// Kit version schema
const kitItemSchema = new Schema({
  id: { type: String, required: true },
  qty: { type: Number, required: true }
}, { _id: false });

const kitVersionSchema = new Schema({
  id: { type: String, required: true }, // reference to logical kit
  name: { type: String, required: true },
  price: { type: Number },
  items: { type: [kitItemSchema], required: true },
  effectiveDate: { type: Date, required: true }, // when this version is valid
}, { timestamps: true });

export const KitVersion = mongoose.model('KitVersion', kitVersionSchema);

// OtherCost version schema
const otherCostVersionSchema = new Schema({
  id: { type: String, required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  contaControle: { type: String },
  category: { type: String, required: true },
  effectiveDate: { type: Date, required: true },
}, { timestamps: true });

export const OtherCostVersion = mongoose.model('OtherCostVersion', otherCostVersionSchema);

// Salary version schema
const salaryVersionSchema = new Schema({
  role: { type: String, required: true },
  month: { type: Number, required: true },
  effectiveDate: { type: Date, required: true },
}, { timestamps: true });

export const SalaryVersion = mongoose.model('SalaryVersion', salaryVersionSchema);
