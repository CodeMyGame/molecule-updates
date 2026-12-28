import React, { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '../components/common/Modal';
import Button from '../components/common/Button';

interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
}

export function useConfirmDialog() {
  const [options, setOptions] = useState<ConfirmDialogOptions | null>(null);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

  const confirm = useCallback((nextOptions: ConfirmDialogOptions) => {
    return new Promise<boolean>((resolve) => {
      resolveRef.current?.(false);
      resolveRef.current = resolve;
      setOptions(nextOptions);
    });
  }, []);

  const close = useCallback((confirmed: boolean) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    setOptions(null);
    resolve?.(confirmed);
  }, []);

  useEffect(() => () => {
    resolveRef.current?.(false);
    resolveRef.current = null;
  }, []);

  const dialog = options ? (
    <Modal
      isOpen
      onClose={() => close(false)}
      title={options.title}
      size="sm"
      closeOnOverlay={false}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => close(false)}>
            {options.cancelLabel}
          </Button>
          <Button
            variant={options.destructive ? 'danger' : 'primary'}
            size="sm"
            onClick={() => close(true)}
          >
            {options.confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-gray-600 dark:text-gray-300">{options.message}</p>
    </Modal>
  ) : null;

  return { confirm, dialog };
}
