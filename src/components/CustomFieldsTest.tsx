import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CustomFieldsModal } from "./CustomFieldsModal";

export const CustomFieldsTest = () => {
  const [showModal, setShowModal] = useState(false);
  
  const sampleCustomFields = [
    {
      id: '1',
      field_title: 'Dietary Restrictions',
      field_type: 'select' as const,
      is_required: false,
      field_options: ['None', 'Vegetarian', 'Vegan', 'Gluten-free', 'Other'],
      display_order: 0
    },
    {
      id: '2',
      field_title: 'T-shirt Size',
      field_type: 'select' as const,
      is_required: true,
      field_options: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      display_order: 1
    },
    {
      id: '3',
      field_title: 'Special Requirements',
      field_type: 'textarea' as const,
      is_required: false,
      display_order: 2
    },
    {
      id: '4',
      field_title: 'Phone Number',
      field_type: 'phone' as const,
      is_required: true,
      display_order: 3
    }
  ];

  const handleSubmit = async (responses: Record<string, string>) => {
    alert('Registration completed!');
    setShowModal(false);
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Custom Fields Test</h1>
      <p className="mb-4">Click the button below to test the custom fields modal:</p>
      <Button onClick={() => setShowModal(true)}>
        Test Custom Fields Modal
      </Button>
      
      <CustomFieldsModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={handleSubmit}
        customFields={sampleCustomFields}
        isLoading={false}
      />
    </div>
  );
}; 