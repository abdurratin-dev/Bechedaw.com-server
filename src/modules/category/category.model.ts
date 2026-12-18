import mongoose from "mongoose";

const { Schema } = mongoose;

const categorySchema = new Schema({
  name: {
    type: String,
    required: [true, 'Category name is required'],
    trim: true,
    minlength: [1, 'Category name cannot be empty'],
    maxlength: [100, 'Category name cannot exceed 100 characters'],
    unique: true // Prevents duplicate category entries (RECOMMENDED)
  },
  
  description: {
    type: String,
    default: '',
    maxlength: [500, 'Description cannot exceed 500 characters'],
    trim: true
  },
  
  image: {
    type: String,
    default: null,
  },
  
  isActive: {
    type: Boolean,
    required: true,
    default: true
  }
  
}, {
    
  timestamps: true
});

export const Category = mongoose.model('Category', categorySchema);