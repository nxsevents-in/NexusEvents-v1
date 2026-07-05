import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";
import { Plus, Trash2, GripVertical, Settings } from "lucide-react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface CustomField {
  id?: string;
  field_title: string;
  field_type: 'text' | 'email' | 'phone' | 'number' | 'textarea' | 'select' | 'multiple_choice' | 'regex';
  is_required: boolean;
  field_options?: string[];
  display_order: number;
  placeholder?: string;
  field_info?: string;
  regex_pattern?: string;
  regex_error_message?: string;
}

interface SortableFieldProps {
  field: CustomField;
  index: number;
  updateCustomField: (index: number, updates: Partial<CustomField>) => void;
  removeCustomField: (index: number) => void;
  addOption: (fieldIndex: number) => void;
  updateOption: (fieldIndex: number, optionIndex: number, value: string) => void;
  removeOption: (fieldIndex: number, optionIndex: number) => void;
}

const SortableField = ({
  field,
  index,
  updateCustomField,
  removeCustomField,
  addOption,
  updateOption,
  removeOption
}: SortableFieldProps) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: field.id || `field-${index}` });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : 'auto',
    opacity: isDragging ? 0.5 : 1,
    position: 'relative' as 'relative', // Cast strictly for TypeScript
  };

  return (
    <div ref={setNodeRef} style={style} className="p-3 bg-white/20 dark:bg-gray-700/20 rounded-lg border border-gray-100/30 dark:border-gray-600/30">
      <div className="flex items-start gap-3">
        <div
          className="flex-shrink-0 mt-2 cursor-grab active:cursor-grabbing hover:text-gray-600 dark:hover:text-gray-300"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="w-4 h-4 text-gray-400" />
        </div>

        <div className="flex-1 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Field Title</label>
              <Input
                value={field.field_title}
                onChange={(e) => updateCustomField(index, { field_title: e.target.value })}
                placeholder="e.g., Dietary Restrictions"
                className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-600/90 text-sm h-8 text-gray-900 dark:text-gray-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Placeholder (optional)</label>
              <Input
                value={field.placeholder ?? ''}
                onChange={(e) => updateCustomField(index, { placeholder: e.target.value })}
                placeholder="e.g., Enter your dietary needs"
                className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-600/90 text-sm h-8 text-gray-900 dark:text-gray-100"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Field info (optional)</label>
            <Input
              value={field.field_info ?? ''}
              onChange={(e) => updateCustomField(index, { field_info: e.target.value })}
              placeholder="Help text shown when attendee clicks the info (i) button"
              className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 hover:bg-white/90 dark:hover:bg-gray-600/90 text-sm h-8 text-gray-900 dark:text-gray-100"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Field Type</label>
              <Select
                value={field.field_type}
                onValueChange={(value: CustomField['field_type']) =>
                  updateCustomField(index, {
                    field_type: value,
                    field_options: (value === 'select' || value === 'multiple_choice') ? ['Option 1'] : undefined
                  })
                }
              >
                <SelectTrigger className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Text</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="phone">Phone</SelectItem>
                  <SelectItem value="number">Number</SelectItem>
                  <SelectItem value="textarea">Long Text</SelectItem>
                  <SelectItem value="select">Dropdown</SelectItem>
                  <SelectItem value="multiple_choice">Multiple choice</SelectItem>
                  <SelectItem value="regex">Regex Text</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {field.field_type === 'regex' && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Regex Pattern</label>
                <Input
                  value={field.regex_pattern ?? ''}
                  onChange={(e) => updateCustomField(index, { regex_pattern: e.target.value })}
                  placeholder="e.g., ^[A-Z]{2}\\d{4}$ for AB1234"
                  className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 font-mono text-gray-900 dark:text-gray-100"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">JavaScript regex pattern (without slashes)</p>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Error Message</label>
                <Input
                  value={field.regex_error_message ?? ''}
                  onChange={(e) => updateCustomField(index, { regex_error_message: e.target.value })}
                  placeholder="e.g., Must be 2 letters followed by 4 digits"
                  className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                />
              </div>
            </div>
          )}

          {(field.field_type === 'select' || field.field_type === 'multiple_choice') && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Options</label>
              <div className="space-y-2">
                {field.field_options?.map((option, optionIndex) => (
                  <div key={optionIndex} className="flex gap-2">
                    <Input
                      value={option}
                      onChange={(e) => updateOption(index, optionIndex, e.target.value)}
                      placeholder={`Option ${optionIndex + 1}`}
                      className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeOption(index, optionIndex)}
                      className="text-red-600 hover:text-red-700 h-8 w-8 p-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => addOption(index)}
                  className="text-blue-600 hover:text-blue-700 h-8 text-xs"
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Add Option
                </Button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Switch
                checked={field.is_required}
                onCheckedChange={(checked) => updateCustomField(index, { is_required: checked })}
              />
              <span className="text-xs text-gray-700 dark:text-gray-300">Required field</span>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => removeCustomField(index)}
              className="text-red-600 hover:text-red-700 h-8 w-8 p-0"
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface CustomFieldsManagerProps {
  customFields: CustomField[];
  onCustomFieldsChange: (fields: CustomField[]) => void;
}

export const CustomFieldsManager = ({
  customFields,
  onCustomFieldsChange
}: CustomFieldsManagerProps) => {
  const { toast } = useToast();
  const [showAddField, setShowAddField] = useState(false);
  const [newField, setNewField] = useState<Partial<CustomField>>({
    field_title: '',
    field_type: 'text',
    is_required: false,
    field_options: [],
    display_order: customFields.length,
    placeholder: '',
    field_info: ''
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      const oldIndex = customFields.findIndex((field, index) => (field.id || `field-${index}`) === active.id);
      const newIndex = customFields.findIndex((field, index) => (field.id || `field-${index}`) === over?.id);

      if (oldIndex !== -1 && newIndex !== -1) {
        const newFields = arrayMove(customFields, oldIndex, newIndex);
        // Update display_order
        newFields.forEach((field, i) => {
          field.display_order = i;
        });
        onCustomFieldsChange(newFields);
      }
    }
  };

  const addCustomField = () => {
    if (!newField.field_title?.trim()) {
      toast({
        title: "Field Title Required",
        description: "Please enter a field title.",
        variant: "destructive",
      });
      return;
    }

    if ((newField.field_type === 'select' || newField.field_type === 'multiple_choice') && (!newField.field_options || newField.field_options.length === 0)) {
      toast({
        title: "Options Required",
        description: "Please add at least one option for select and multiple choice fields.",
        variant: "destructive",
      });
      return;
    }

    const field: CustomField = {
      id: `temp-${Date.now()}`,
      field_title: newField.field_title.trim(),
      field_type: newField.field_type!,
      is_required: newField.is_required || false,
      field_options: (newField.field_type === 'select' || newField.field_type === 'multiple_choice') ? newField.field_options : undefined,
      display_order: newField.display_order || customFields.length,
      placeholder: newField.placeholder?.trim() || undefined,
      field_info: newField.field_info?.trim() || undefined
    };

    onCustomFieldsChange([...customFields, field]);
    setNewField({
      field_title: '',
      field_type: 'text',
      is_required: false,
      field_options: [],
      display_order: customFields.length + 1,
      placeholder: '',
      field_info: ''
    });
    setShowAddField(false);
  };

  const updateCustomField = (index: number, updates: Partial<CustomField>) => {
    const updatedFields = [...customFields];
    updatedFields[index] = { ...updatedFields[index], ...updates };
    onCustomFieldsChange(updatedFields);
  };

  const removeCustomField = (index: number) => {
    const updatedFields = customFields.filter((_, i) => i !== index);
    // Update display order for remaining fields
    updatedFields.forEach((field, i) => {
      field.display_order = i;
    });
    onCustomFieldsChange(updatedFields);
  };

  const addOption = (fieldIndex: number) => {
    const field = customFields[fieldIndex];
    const newOptions = [...(field.field_options || []), ''];
    updateCustomField(fieldIndex, { field_options: newOptions });
  };

  const updateOption = (fieldIndex: number, optionIndex: number, value: string) => {
    const field = customFields[fieldIndex];
    const newOptions = [...(field.field_options || [])];
    newOptions[optionIndex] = value;
    updateCustomField(fieldIndex, { field_options: newOptions });
  };

  const removeOption = (fieldIndex: number, optionIndex: number) => {
    const field = customFields[fieldIndex];
    const newOptions = (field.field_options || []).filter((_, i) => i !== optionIndex);
    updateCustomField(fieldIndex, { field_options: newOptions });
  };

  return (
    <div className="bg-white/30 dark:bg-gray-800/30 backdrop-blur-md rounded-2xl p-3 lg:p-4 shadow-sm border border-gray-100/20 dark:border-gray-700/20">
      <div className="space-y-3 lg:space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Settings className="w-4 h-4 text-gray-500 dark:text-gray-400" />
            <span className="font-semibold text-gray-900 dark:text-gray-100 text-sm lg:text-base">Custom Fields</span>
          </div>
          <Button
            onClick={() => setShowAddField(true)}
            size="sm"
            className="bg-gray-600 hover:bg-gray-700 text-white h-8 px-3 text-xs"
          >
            <Plus className="w-3 h-3 mr-1" />
            Add Field
          </Button>
        </div>

        <p className="text-xs text-gray-600 dark:text-gray-400">
          Collect additional information from attendees during registration.
        </p>

        {customFields.length === 0 && !showAddField && (
          <div className="text-center py-6 text-gray-500 dark:text-gray-400">
            <Settings className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No custom fields added yet.</p>
            <p className="text-xs">Click "Add Field" to get started.</p>
          </div>
        )}

        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={customFields.map((f, i) => f.id || `field-${i}`)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-3">
              {customFields.map((field, index) => (
                <SortableField
                  key={field.id || `field-${index}`}
                  field={field}
                  index={index}
                  updateCustomField={updateCustomField}
                  removeCustomField={removeCustomField}
                  addOption={addOption}
                  updateOption={updateOption}
                  removeOption={removeOption}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        {showAddField && (
          <div className="p-3 bg-blue-50/50 dark:bg-blue-900/20 rounded-lg border border-blue-200/30 dark:border-blue-600/30">
            <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-3 text-sm">Add New Field</h4>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Field Title</label>
                  <Input
                    value={newField.field_title}
                    onChange={(e) => setNewField({ ...newField, field_title: e.target.value })}
                    placeholder="e.g., Dietary Restrictions"
                    className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Placeholder (optional)</label>
                  <Input
                    value={newField.placeholder ?? ''}
                    onChange={(e) => setNewField({ ...newField, placeholder: e.target.value })}
                    placeholder="e.g., Enter your dietary needs"
                    className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Field info (optional)</label>
                <Input
                  value={newField.field_info ?? ''}
                  onChange={(e) => setNewField({ ...newField, field_info: e.target.value })}
                  placeholder="Help text shown when attendee clicks the info (i) button"
                  className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Field Type</label>
                <Select
                  value={newField.field_type}
                  onValueChange={(value: CustomField['field_type']) =>
                    setNewField({
                      ...newField,
                      field_type: value,
                      field_options: (value === 'select' || value === 'multiple_choice') ? ['Option 1'] : []
                    })
                  }
                >
                  <SelectTrigger className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">Text</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="phone">Phone</SelectItem>
                    <SelectItem value="number">Number</SelectItem>
                    <SelectItem value="textarea">Long Text</SelectItem>
                    <SelectItem value="select">Dropdown</SelectItem>
                    <SelectItem value="multiple_choice">Multiple choice</SelectItem>
                    <SelectItem value="regex">Regex Text</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {newField.field_type === 'regex' && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Regex Pattern</label>
                    <Input
                      value={newField.regex_pattern ?? ''}
                      onChange={(e) => setNewField({ ...newField, regex_pattern: e.target.value })}
                      placeholder="e.g., ^[A-Z]{2}\d{4}$ for AB1234"
                      className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 font-mono text-gray-900 dark:text-gray-100"
                    />
                    <p className="text-xs text-gray-500 dark:text-gray-400">JavaScript regex pattern (without slashes)</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Error Message</label>
                    <Input
                      value={newField.regex_error_message ?? ''}
                      onChange={(e) => setNewField({ ...newField, regex_error_message: e.target.value })}
                      placeholder="e.g., Must be 2 letters followed by 4 digits"
                      className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                    />
                  </div>
                </div>
              )}

              {(newField.field_type === 'select' || newField.field_type === 'multiple_choice') && (
                <div className="space-y-2">
                  <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Options</label>
                  <div className="space-y-2">
                    {newField.field_options?.map((option, index) => (
                      <div key={index} className="flex gap-2">
                        <Input
                          value={option}
                          onChange={(e) => {
                            const newOptions = [...(newField.field_options || [])];
                            newOptions[index] = e.target.value;
                            setNewField({ ...newField, field_options: newOptions });
                          }}
                          placeholder={`Option ${index + 1}`}
                          className="bg-white/80 dark:bg-gray-600/80 border-gray-200 dark:border-gray-600 text-sm h-8 text-gray-900 dark:text-gray-100"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const newOptions = (newField.field_options || []).filter((_, i) => i !== index);
                            setNewField({ ...newField, field_options: newOptions });
                          }}
                          className="text-red-600 hover:text-red-700 h-8 w-8 p-0"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const newOptions = [...(newField.field_options || []), ''];
                        setNewField({ ...newField, field_options: newOptions });
                      }}
                      className="text-blue-600 hover:text-blue-700 h-8 text-xs"
                    >
                      <Plus className="w-3 h-3 mr-1" />
                      Add Option
                    </Button>
                  </div>
                </div>
              )}

              <div className="flex items-center space-x-2">
                <Switch
                  checked={newField.is_required}
                  onCheckedChange={(checked) => setNewField({ ...newField, is_required: checked })}
                />
                <span className="text-xs text-gray-700 dark:text-gray-300">Required field</span>
              </div>

              <div className="flex gap-2">
                <Button onClick={addCustomField} className="bg-blue-600 hover:bg-blue-700 text-white h-8 text-xs">
                  Add Field
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAddField(false);
                    setNewField({
                      field_title: '',
                      field_type: 'text',
                      is_required: false,
                      field_options: [],
                      display_order: customFields.length,
                      placeholder: '',
                      field_info: ''
                    });
                  }}
                  className="h-8 text-xs"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}; 