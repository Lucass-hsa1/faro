export const MODELOS = {
  'mobileclip-s0': { hub: 'Xenova/mobileclip_s0', tipo: 'clip', dtype: 'fp16', dtypeTexto: 'fp16', licenca: 'Apple (restrita)' },
  'mobileclip-s2': { hub: 'Xenova/mobileclip_s2', tipo: 'clip', dtype: 'fp16', dtypeTexto: 'fp16', licenca: 'Apple (restrita)' },
  'clip-b32-q8': { hub: 'Xenova/clip-vit-base-patch32', tipo: 'clip', dtype: 'q8', dtypeTexto: 'q8', licenca: 'MIT' },
  'clip-b32-q4f16': { hub: 'Xenova/clip-vit-base-patch32', tipo: 'clip', dtype: 'q4f16', dtypeTexto: 'q8', licenca: 'MIT' },
  'siglip2-b16-q8': { hub: 'onnx-community/siglip2-base-patch16-224-ONNX', tipo: 'siglip', dtype: 'q8', dtypeTexto: 'q8', licenca: 'Apache-2.0' },
  'siglip2-b16-q4f16': { hub: 'onnx-community/siglip2-base-patch16-224-ONNX', tipo: 'siglip', dtype: 'q4f16', dtypeTexto: 'q8', licenca: 'Apache-2.0' },
  'dinov2-s-q8': { hub: 'Xenova/dinov2-small', tipo: 'dino', dtype: 'q8', licenca: 'Apache-2.0' },
}
